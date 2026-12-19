import React, { useEffect, useState, useRef } from "react";
import {
  View,
  Pressable,
  ScrollView,
  Alert,
  Share,
  Linking,
  AppState,
} from "react-native";

import {
  Home,
  MapPin,
  Users,
  Clock,
  User,
  ShieldCheck,
  Timer as Watch,
  Phone,
  Send,
  Navigation,
} from "lucide-react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useAudioPlayer } from "expo-audio";
import * as H from "expo-haptics";
import * as L from "expo-location";
import * as SMS from "expo-sms";
import NetInfo from "@react-native-community/netinfo";
import { sendEmailVerification, sendPasswordResetEmail } from "firebase/auth";
import {
  useData,
  leave,
  change,
  flush,
  auth,
  id,
  log,
  type Event,
} from "../src/data";
import { type Fix, normalize, message, remaining, describe } from "../src/core";
import { type Live, start, stop, current, locate, push } from "../src/location";
import {
  B,
  T,
  s,
  Card,
  F,
  palette,
  run,
  confirm,
  open,
  red,
  purple,
} from "../src/ui";

import People from "../src/people";
import MapPanel from "../src/map";
import { History, Lines, Timer, Tips, timer } from "../src/tools";
const tabs = ["Home", "Map", "Contacts", "History", "Profile"];
const dial = () => {
  const e = useData.getState().d.events.find((x) => x.status === "Active");
  if (e) log(e.id, "112 dialer requested · call unconfirmed");
  return open("tel:112");
};
export default function Dashboard() {
  const { uid, d, sync } = useData(),
    { prefs, contacts, events } = d,
    c = palette(prefs.dark);
  const [page, go] = useState("Home"),
    [now, tick] = useState(Date.now()),
    [point, pin] = useState<Fix | null>(null),
    [gps, g] = useState("GPS not checked"),
    [online, net] = useState(false),
    [sound, ring] = useState(false),
    [end, count] = useState(0),
    [live, setLive] = useState<Live | null>(null),
    [name, n] = useState(d.name),
    [phone, m] = useState(d.phone),
    [caller, setCaller] = useState("Home"),
    [call, at] = useState(0),
    [answered, accept] = useState(0),
    [delay, after] = useState(10);
  const player = useAudioPlayer(require("../siren.wav")),
    active = events.find((x) => x.status === "Active"),
    busy = useRef(false),
    sharing = useRef(false),
    scroll = useRef<ScrollView>(null);
  const settings = (p: Partial<typeof prefs>) =>
    change({ prefs: { ...prefs, ...p } });
  const navigate = (x: string) => {
    go(x);
    scroll.current?.scrollTo({ y: 0, animated: false });
  };
  const buzz = () => {
    if (prefs.vibrate)
      void H.notificationAsync(H.NotificationFeedbackType.Warning).catch(
        () => {},
      );
  };
  function siren(on: boolean) {
    player.loop = true;
    if (on) {
      player.play();
      buzz();
    } else player.pause();
    ring(on);
  }
  async function refresh(ask = true) {
    g("Locating…");
    const p = await locate(ask).catch(() => null);
    if (p) pin(p);
    g(
      p
        ? Date.now() - p.time > 60000
          ? "Last known"
          : "GPS fix"
        : "GPS unavailable",
    );
    return p;
  }
  async function halt() {
    try {
      await stop();
    } finally {
      setLive(await current());
    }
  }
  async function shareLive(p: Fix | null, incidentId: string | null = null) {
    if (!p || Date.now() - p.time > 120000)
      throw Error("Refresh GPS for a recent position.");
    if (sharing.current) throw Error("Already starting sharing.");
    sharing.current = true;
    try {
      const x = await start(p, incidentId);
      setLive(x);
      return x;
    } finally {
      sharing.current = false;
    }
  }
  useEffect(() => {
    const t = setInterval(() => tick(Date.now()), 1000);
    const unsubscribe = NetInfo.addEventListener((x) => {
      net(!!x.isConnected && x.isInternetReachable !== false);
      if (x.isConnected) void flush();
    });
    const a = AppState.addEventListener("change", (x) => {
      if (x === "active") {
        tick(Date.now());
        void current().then(setLive);
        void flush();
      }
    });
    void current().then(setLive);
    void refresh(false);
    return () => {
      clearInterval(t);
      unsubscribe();
      a.remove();
    };
  }, []);
  useEffect(() => {
    if (!live) return;
    let working = false;
    async function update() {
      if (working) return;
      working = true;
      try {
        const x = await current();
        if (!x) {
          setLive(null);
          return;
        }
        if (x.stop || Date.now() >= x.expires) {
          await halt();
          return;
        }
        if (AppState.currentState === "active") {
          const p = await refresh(false);
          if (p) await push(p);
        }
      } catch {
        g("Live update unconfirmed");
      } finally {
        working = false;
      }
    }
    const t = setInterval(update, 20000);
    return () => clearInterval(t);
  }, [live?.id, live?.stop]);
  function sos() {
    if (active || end || busy.current) {
      navigate("Home");
      return;
    }
    at(0);
    accept(0);
    navigate("Home");
    buzz();
    void refresh(false);
    count(Date.now() + prefs.delay * 1000);
  }
  const record = (cancelled: boolean): Event => ({
    id: id(),
    time: Date.now(),
    point: null,
    contacts: contacts.map((x) => x.id),
    actions: [cancelled ? "Cancelled before preparation" : "SOS activated"],
    status: cancelled ? "Cancelled" : "Active",
    ...(cancelled ? { ended: Date.now() } : {}),
  });
  function cancel() {
    count(0);
    change({ events: [record(true), ...events] });
  }
  async function compose(e: Event, liveUrl = "") {
    const phones = contacts
      .filter((x) => e.contacts.includes(x.id))
      .map((x) => x.phone);
    if (!phones.length) {
      log(e.id, "No saved recipients. Use Share or dial 112.");
      return;
    }
    try {
      if (!(await SMS.isAvailableAsync())) throw Error();
      if (
        !useData
          .getState()
          .d.events.some((x) => x.id === e.id && x.status === "Active")
      )
        return;
      log(e.id, "SMS prepared · requesting composer");
      const result = await SMS.sendSMSAsync(
        phones,
        message(d.name, e.time, e.point, liveUrl),
      );
      log(
        e.id,
        "Composer result: " + result.result + " · delivery unconfirmed",
      );
    } catch {
      log(e.id, "SMS unavailable · use Share or dial 112");
    }
  }
  async function activate() {
    if (busy.current) return;
    busy.current = true;
    count(0);
    const e = record(false);
    change({ events: [e, ...events] });
    const ongoing = () =>
      useData
        .getState()
        .d.events.some((x) => x.id === e.id && x.status === "Active");
    try {
      if (prefs.loud) void run(() => siren(true));
      const p =
        (await Promise.race([
          refresh(false),
          new Promise<null>((r) => setTimeout(() => r(null), 2500)),
        ])) || (point && Date.now() - point.time < 3600000 ? point : null);
      if (!ongoing()) return;
      log(
        e.id,
        p
          ? "Recorded fix · " + new Date(p.time).toLocaleString()
          : "Location unavailable",
        { point: p },
      );
      let url = "";
      if (prefs.live && online && contacts.length && ongoing()) {
        try {
          const x =
            live &&
            (await current())?.id === live.id &&
            !live.stop &&
            live.expires > Date.now()
              ? live
              : await shareLive(p, e.id);
          if (!ongoing()) {
            await halt();
            return;
          }
          url = x.url;
          log(e.id, "Live link prepared for 30-minute session");
        } catch {
          log(e.id, "Live sharing unavailable");
        }
      }
      if (ongoing()) await compose({ ...e, point: p }, url);
    } finally {
      busy.current = false;
    }
  }
  useEffect(() => {
    if (end && now >= end) void run(activate);
  }, [now, end]);
  function resolve(status: "Cancelled" | "Resolved") {
    if (!active) return;
    log(active.id, status, { status, ended: Date.now() });
    void run(() => siren(false));
    void run(halt);
  }
  const left = remaining(d.timer, now);
  const toggle = (label: string, key: "dark" | "loud" | "live" | "vibrate") => (
    <B
      label={label + (prefs[key] ? " · On" : " · Off")}
      on={() => {
        if (key === "live" && !prefs.live)
          return confirm(
            "Include a live link in SOS?",
            "Anyone with the link can view your latest location for up to 30 minutes. Requires Firebase and GPS. Stopping needs internet.",
            () => settings({ live: true }),
          );
        settings({ [key]: !prefs[key] });
        if (key === "loud") siren(false);
      }}
    />
  );
  async function exit(erase: boolean) {
    if (sharing.current || busy.current)
      throw Error("Please wait for the current action to finish.");
    if (active) throw Error("End the active emergency first.");
    await halt();
    if (d.timer) await timer(0);
    siren(false);
    await leave(erase);
  }
  if (end)
    return (
      <View style={[s.center, s.page, { flex: 1 }]}>
        <T bold size={26}>
          Preparing SOS in
        </T>
        <T color={red} size={80} bold>
          {remaining(end, now)}
        </T>
        <T>Review recipients and tap Send in Messages.</T>
        <B label="Cancel SOS" tone={purple} on={cancel} />
        <B label="Dial 112" on={dial} />
      </View>
    );
  if (call && now >= call && !active)
    return (
      <View style={[s.center, s.page, { flex: 1 }]}>
        <T>SafeHer · Simulated call</T>
        <T bold size={38}>
          {caller}
        </T>
        <T>
          {answered
            ? Math.floor((now - answered) / 1000) + " seconds"
            : "Incoming simulation"}
        </T>
        {!answered && (
          <B label="Accept" tone="#147541" on={() => accept(Date.now())} />
        )}
        <B
          label={answered ? "End" : "Decline"}
          tone={red}
          on={() => {
            at(0);
            accept(0);
          }}
        />
        <B label="SOS" on={sos} />
      </View>
    );
  const url = live && !live.stop && live.expires > now ? live.url : "";
  return (
    <>
      <View
        style={[
          s.row,
          {
            paddingHorizontal: 18,
            paddingVertical: 9,
            justifyContent: "space-between",
          },
        ]}
      >
        <View style={s.row}>
          <ShieldCheck color={c.accent} size={26} />
          <T bold size={21}>
            SafeHer
          </T>
        </View>
        <B label="Dial 112" on={dial} />
      </View>
      {active && page !== "Home" && (
        <B
          label="Active SOS · Return to controls"
          tone={red}
          on={() => navigate("Home")}
        />
      )}
      <ScrollView
        ref={scroll}
        contentContainerStyle={s.page}
        keyboardShouldPersistTaps="handled"
      >
        {sound && (
          <B label="Siren playing · Stop" tone={red} on={() => siren(false)} />
        )}
        {active && page === "Home" && (
          <Card>
            <T bold color={red} size={24}>
              Emergency active
            </T>
            <T>{active.actions.slice(-3).join("\n")}</T>
            <T>No delivery confirmation. Check Messages.</T>
            <B
              label="Open SMS again"
              on={() => compose(active, prefs.live ? url : "")}
              disabled={busy.current}
            />
            <B
              label="Share alert manually"
              on={() =>
                Share.share({
                  message: message(
                    d.name,
                    active.time,
                    active.point,
                    prefs.live ? url : "",
                  ),
                })
              }
            />
            <B
              label="Resolve and stop sharing"
              tone={purple}
              on={() => resolve("Resolved")}
            />
            <B label="Cancel emergency" on={() => resolve("Cancelled")} />
          </Card>
        )}
        {live && (
          <Card>
            <T bold>
              {url
                ? (live.bg ? "Background enabled" : "Foreground only") +
                  " · " +
                  remaining(live.expires, now) +
                  "s left"
                : "Sharing ended locally · checking revocation"}
            </T>
            <T>
              Updates require GPS and network. Recipients may see an older fix
              until expiry.
            </T>
            {!!url && (
              <B
                label="Share private link"
                on={() => Share.share({ message: url })}
              />
            )}
            <B label="Stop sharing" on={halt} />
          </Card>
        )}
        {!!d.timer && page !== "Timer" && (
          <B
            label={
              left
                ? "Check-in · " + Math.ceil(left / 60) + " min"
                : "Missed check-in · Open options"
            }
            tone={left ? purple : red}
            on={() => navigate("Timer")}
          />
        )}
        {page !== "Home" && (
          <T bold size={27}>
            {page}
          </T>
        )}
        {page === "Home" && (
          <>
            <LinearGradient
              colors={["#48209D", "#762CDA", "#982F93"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{ padding: 18, borderRadius: 22, gap: 6 }}
            >
              <T color="white" bold size={22}>
                Hello, {d.name.split(" ")[0] || "there"}
              </T>
              <T color="white">
                {online ? "Online" : "Offline"} · {gps} · {contacts.length}/5
                contacts
              </T>
              <Pressable
                accessibilityRole="button"
                onPress={() => void run(() => refresh())}
              >
                <T color="white" bold>
                  {point
                    ? (point.address ||
                        point.latitude.toFixed(4) +
                          ", " +
                          point.longitude.toFixed(4)) +
                      " · " +
                      new Date(point.time).toLocaleTimeString()
                    : "Allow GPS for SOS and maps"}
                </T>
              </Pressable>
            </LinearGradient>
            {!active && (
              <View style={[s.center, { gap: 8 }]}>
                <T bold>{live ? "Sharing session" : "No active emergency"}</T>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Start emergency SOS countdown"
                  onPress={sos}
                  style={({ pressed }) => [
                    s.center,
                    {
                      height: 174,
                      width: 174,
                      borderRadius: 90,
                      borderWidth: 10,
                      borderColor: "#FFDADA",
                      backgroundColor: pressed ? "#A81919" : red,
                      elevation: 5,
                    },
                  ]}
                >
                  <T size={44} color="white" bold>
                    SOS
                  </T>
                  <T color="white">{prefs.delay}s to cancel</T>
                </Pressable>
                <T>
                  {contacts.length
                    ? "You must press Send in Messages."
                    : "Add contacts for SOS texting."}
                </T>
              </View>
            )}
            <View style={s.row}>
              {[Send, Navigation, Watch, Phone].map((Icon, i) => (
                <Pressable
                  key={i}
                  accessibilityRole="button"
                  onPress={() =>
                    navigate(["Share", "Map", "Timer", "Helplines"][i])
                  }
                  style={[
                    s.center,
                    {
                      width: "48%",
                      backgroundColor: c.card,
                      borderColor: c.line,
                      borderWidth: 1,
                      borderRadius: 17,
                      paddingVertical: 14,
                      gap: 7,
                    },
                  ]}
                >
                  <Icon color={c.accent} />
                  <T bold>
                    {
                      [
                        "Share location",
                        "Nearby help",
                        "Safety timer",
                        "Helplines",
                      ][i]
                    }
                  </T>
                </Pressable>
              ))}
            </View>
            <View style={s.row}>
              <B
                label={sound ? "Stop siren" : "Play siren"}
                on={() =>
                  sound
                    ? siren(false)
                    : confirm(
                        "Play loud siren?",
                        "Uses your device media volume.",
                        () => siren(true),
                      )
                }
              />
              <B label="Simulate call" on={() => navigate("Call")} />
              <B label="Tips" on={() => navigate("Tips")} />
            </View>
            <T bold>Recent activity</T>
            <T>
              {events.length
                ? events[0].status +
                  " · " +
                  new Date(events[0].time).toLocaleString()
                : "No recorded emergencies"}
            </T>
          </>
        )}
        {page === "Contacts" && <People />}
        {page === "History" && <History />}
        {page === "Map" && <MapPanel p={point} refresh={refresh} />}
        {page === "Timer" && <Timer now={now} sos={sos} />}
        {page === "Tips" && <Tips />}
        {page === "Helplines" && <Lines />}
        {page === "Share" && (
          <Card>
            <T>{describe(point)}</T>
            <B label="Refresh location" on={() => refresh()} />
            <B
              label="Share one position"
              disabled={!point}
              on={() => Share.share({ message: describe(point) })}
            />
            <T>
              Live sharing sends GPS updates to Firebase. Anyone with the link
              can view the latest fix. Keep the app open unless background
              access is enabled.
            </T>
            {!live && (
              <B
                label="Start 30-minute session"
                tone={purple}
                on={() =>
                  confirm(
                    "Share live position?",
                    "You can revoke access online. Send the link separately.",
                    async () => shareLive(await refresh()),
                  )
                }
              />
            )}
          </Card>
        )}
        {page === "Call" && (
          <Card>
            <T>Simulation only · Keep SafeHer open.</T>
            <F label="Caller" value={caller} set={setCaller} />
            <View style={s.row}>
              {[5, 10, 30, 60].map((x) => (
                <B
                  key={x}
                  label={x + "s"}
                  tone={delay === x ? purple : ""}
                  on={() => after(x)}
                />
              ))}
            </View>
            <B
              label={
                call
                  ? "Cancel · " + remaining(call, now) + "s"
                  : "Schedule simulation"
              }
              on={() => at(call ? 0 : Date.now() + delay * 1000)}
            />
          </Card>
        )}
        {page === "Profile" && (
          <>
            <Card>
              <T>
                {auth?.currentUser?.email || "Local mode"} · {sync}
              </T>
              <F label="Full name" value={name} set={n} />
              <F label="Mobile" value={phone} set={m} />
              <B
                label="Save profile"
                tone={purple}
                on={() => {
                  if (!name.trim()) throw Error("Enter a name");
                  change({ name: name.trim(), phone: normalize(phone) });
                  Alert.alert("Profile saved locally");
                }}
              />
              <B
                label="Manage trusted contacts"
                on={() => navigate("Contacts")}
              />
              {auth?.currentUser && (
                <>
                  {!auth.currentUser.emailVerified && (
                    <B
                      label="Send verification email"
                      on={() => {
                        const user = auth?.currentUser;
                        if (!user) throw Error("Please sign in again.");
                        return sendEmailVerification(user);
                      }}
                    />
                  )}
                  <B
                    label="Email password reset link"
                    on={() => {
                      const email = auth?.currentUser?.email;
                      if (!auth || !email) throw Error("Please sign in again.");
                      return sendPasswordResetEmail(auth, email);
                    }}
                  />
                </>
              )}
            </Card>
            <Card>
              <T bold size={19}>
                SOS preferences
              </T>
              <View style={s.row}>
                {[3, 5, 10, 15].map((x) => (
                  <B
                    key={x}
                    label={x + " sec"}
                    tone={prefs.delay === x ? purple : ""}
                    on={() => settings({ delay: x })}
                  />
                ))}
              </View>
              {toggle("Vibration", "vibrate")}
              {toggle("Siren during SOS", "loud")}
              {toggle("Live link during SOS", "live")}
              {toggle("Dark mode", "dark")}
              <B
                label="Allow background GPS"
                on={() =>
                  confirm(
                    "Allow updates while minimized?",
                    "Only during live sessions. Android displays a notification. Choose Allow all the time in Settings if prompted.",
                    async () => {
                      if ((await L.requestForegroundPermissionsAsync()).granted)
                        await L.requestBackgroundPermissionsAsync();
                    },
                  )
                }
              />
              <B
                label="App permissions and notifications"
                on={() => Linking.openSettings()}
              />
            </Card>
            <Card>
              <T bold>SafeHer · Your Safety Companion</T>
              <T>
                Student MVP · No dispatch or delivery guarantee. Contacts,
                incident positions, timers and preferences are saved on this
                device and synced to your Firebase account when configured.
                Logout retains a device cache. Delete your account here to erase
                records. SMS, shared copies and other devices are outside this
                control. Maps and nearby searches use third-party services.
              </T>
              <B label="Log out" on={() => exit(false)} />
              <B
                label={uid === "local" ? "Erase local data" : "Delete account"}
                tone={red}
                on={() =>
                  confirm(
                    "Permanently delete your data?",
                    "This cannot be undone. Cloud deletion requires a recent sign-in.",
                    () => exit(true),
                  )
                }
              />
            </Card>
          </>
        )}
      </ScrollView>
      <View
        style={{
          flexDirection: "row",
          backgroundColor: c.card,
          paddingVertical: 8,
          borderTopWidth: 1,
          borderColor: c.line,
        }}
      >
        {[Home, MapPin, Users, Clock, User].map((Icon, i) => {
          const color = tabs[i] === page ? c.accent : c.muted;
          return (
            <Pressable
              accessibilityRole="tab"
              accessibilityState={{ selected: tabs[i] === page }}
              key={i}
              style={[s.center, { flex: 1, minHeight: 52, gap: 4 }]}
              onPress={() => navigate(tabs[i])}
            >
              <Icon size={22} color={color} />
              <T size={12} color={color} bold>
                {tabs[i]}
              </T>
            </Pressable>
          );
        })}
      </View>
    </>
  );
}
