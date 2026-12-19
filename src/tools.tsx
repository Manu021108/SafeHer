import React, { useState } from "react";
import { View } from "react-native";
import * as N from "expo-notifications";
import { change, useData } from "./data";
import { B, T, F, Card, confirm, purple, s, open } from "./ui";
import { remaining, duration, link } from "./core";
N.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});
export async function timer(end: number) {
  const { notice } = useData.getState().d;
  if (notice) await N.cancelScheduledNotificationAsync(notice).catch(() => {});
  const prior = useData.getState().d.timer;
  change({
    timer: end,
    notice: "",
    timerInfo: {
      startedAt: prior ? useData.getState().d.timerInfo.startedAt : Date.now(),
      updatedAt: Date.now(),
      status: end ? "Running" : "Closed",
    },
  });
  if (!end) return;
  await N.setNotificationChannelAsync("arrival", {
    name: "Check-ins",
    importance: N.AndroidImportance.HIGH,
  });
  if (!(await N.requestPermissionsAsync()).granted)
    throw Error("Timer running in app only. Notifications are disabled.");
  const token = await N.scheduleNotificationAsync({
    content: {
      title: "SafeHer check-in due",
      body: "Open SafeHer to check in or prepare SOS.",
    },
    trigger: {
      type: N.SchedulableTriggerInputTypes.DATE,
      date: new Date(end),
      channelId: "arrival",
    },
  });
  if (useData.getState().d.timer === end) change({ notice: token });
  else await N.cancelScheduledNotificationAsync(token);
}
export function Timer({ now, sos }: { now: number; sos: () => void }) {
  const [m, set] = useState("15"),
    end = useData().d.timer;
  return (
    <Card>
      <T bold size={22}>
        {end ? remaining(end, now) + " seconds left" : "Check in after…"}
      </T>
      <T>
        Allow notifications for a reminder when the timer ends. Reminders may be
        delayed. A missed check-in never sends an automatic alert.
      </T>
      {end ? (
        <>
          <T>{new Date(end).toLocaleString()}</T>
          <B label="I have arrived safely" tone={purple} on={() => timer(0)} />
          <B
            label="Extend 5 minutes"
            on={() => timer(Math.max(Date.now(), end) + 300000)}
          />
          <B label="Cancel timer" on={() => timer(0)} />
          <B label="Start SOS" on={sos} />
        </>
      ) : (
        <>
          <View style={s.row}>
            {[5, 10, 15, 30, 60].map((x) => (
              <B
                key={x}
                label={x + " min"}
                on={() => set(String(x))}
                tone={m === String(x) ? purple : ""}
              />
            ))}
          </View>
          <F label="Custom minutes" value={m} set={set} />
          <B
            label="Start timer"
            tone={purple}
            on={() => timer(Date.now() + duration(m))}
          />
        </>
      )}
    </Card>
  );
}
export function History() {
  const [date, set] = useState(""),
    [status, filter] = useState("All"),
    events = useData().d.events;
  const rows = events.filter(
    (e) =>
      (status === "All" || status === e.status) &&
      new Date(e.time).toLocaleDateString().includes(date),
  );
  return (
    <>
      <F
        label={"Date contains · " + new Date().toLocaleDateString()}
        value={date}
        set={set}
      />
      <View style={s.row}>
        {["All", "Active", "Resolved", "Cancelled"].map((x) => (
          <B
            key={x}
            label={x}
            tone={x === status ? purple : ""}
            on={() => filter(x)}
          />
        ))}
      </View>
      {!rows.length && <T>No matching incidents.</T>}
      {rows.map((e) => (
        <Card key={e.id}>
          <T bold>
            {e.status} · {new Date(e.time).toLocaleString()}
          </T>
          <T>{e.contacts.length} contact references</T>
          <T>{e.actions.join("\n")}</T>
          {e.point && (
            <B
              label={e.point.address || "Map position"}
              on={() => open(link(e.point!))}
            />
          )}
          {e.ended && <T>Ended {new Date(e.ended).toLocaleString()}</T>}
          {e.status !== "Active" && (
            <B
              label="Delete record"
              on={() =>
                confirm(
                  "Delete incident?",
                  "This removes the saved record.",
                  () =>
                    change({ events: events.filter((x) => x.id !== e.id) }, [
                      "incidents/" + e.id,
                    ]),
                )
              }
            />
          )}
        </Card>
      ))}
    </>
  );
}
export function Lines() {
  return (
    <>
      {[
        ["112", "Emergency response", "Police, fire or medical emergency"],
        ["181", "Women Helpline", "Support and referrals · where available"],
        [
          "108",
          "Ambulance",
          "Medical transport · regional availability varies",
        ],
        ["1098", "Child Helpline", "Support for children in distress"],
        ["1930", "Financial cyber fraud", "Report online financial fraud"],
      ].map(([n, title, desc]) => (
        <Card key={n}>
          <T bold size={19}>
            {title}
          </T>
          <T>{desc}</T>
          <B label={"Dial " + n} tone={purple} on={() => open("tel:" + n)} />
        </Card>
      ))}
      <B
        label="India helpline directory"
        on={() => open("https://www.india.gov.in/directory/helpline")}
      />
    </>
  );
}
export function Tips() {
  return (
    <>
      {Object.entries({
        "Personal safety":
          "If possible, move toward a staffed place and ask someone specific for help.",
        Travel: "Agree on a check-in time with someone you trust.",
        "Online safety": "Review who can access shared locations and accounts.",
        "Public transport":
          "Note the route and vehicle number if you can do so comfortably.",
        "Emergency preparedness":
          "Practise with a consenting contact using Test SMS.",
        Cybercrime:
          "Keep transaction references and report suspected financial fraud promptly.",
        Workplace:
          "Document concerns privately and look up trusted reporting channels.",
      }).map(([a, b]) => (
        <Card key={a}>
          <T bold>{a}</T>
          <T>{b}</T>
        </Card>
      ))}
    </>
  );
}
