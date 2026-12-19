import React, { useState } from "react";
import { View, Share } from "react-native";
import MapView, { Marker } from "react-native-maps";
import Constants from "expo-constants";
import { T, B, s, Card, purple, open, confirm } from "./ui";
import { link, describe, type Fix } from "./core";
import { nearby, type Place } from "./location";
export default function MapPanel({
  p,
  refresh,
}: {
  p: Fix | null;
  refresh: () => unknown;
}) {
  const [kind, k] = useState("police"),
    [radius, r] = useState(3000),
    [items, list] = useState<Place[]>([]),
    [status, set] = useState("");
  const reset = () => {
    list([]);
    set("");
  };
  return (
    <>
      <Card>
        <T bold>
          {p ? describe(p) : "Allow location for GPS and nearby search"}
        </T>
        {p && (
          <>
            <T>
              Accuracy ·{" "}
              {p.accuracy === null ? "unknown" : Math.round(p.accuracy) + " m"}
            </T>
            {Constants.expoConfig?.extra?.maps ? (
              <MapView
                style={{ height: 245 }}
                initialRegion={{
                  latitude: p.latitude,
                  longitude: p.longitude,
                  latitudeDelta: 0.06,
                  longitudeDelta: 0.06,
                }}
                key={p.latitude.toFixed(3) + "," + p.longitude.toFixed(3)}
              >
                <Marker
                  coordinate={p}
                  pinColor={purple}
                  title="Your recorded position"
                />
                {items.map((x, i) => (
                  <Marker key={i} coordinate={x} title={x.name} />
                ))}
              </MapView>
            ) : (
              <B label="Open in Maps" on={() => open(link(p))} />
            )}
            <B
              label="Share recorded position"
              on={() => Share.share({ message: describe(p) })}
            />
          </>
        )}
        <B
          label="Refresh GPS"
          on={() => {
            reset();
            return refresh();
          }}
        />
      </Card>
      <T bold size={21}>
        Nearby help
      </T>
      <View style={s.row}>
        {["police", "hospital", "clinic", "pharmacy"].map((x) => (
          <B
            key={x}
            label={x}
            tone={kind === x ? purple : ""}
            on={() => {
              reset();
              k(x);
            }}
          />
        ))}
      </View>
      <View style={s.row}>
        {[1000, 3000, 5000].map((x) => (
          <B
            key={x}
            label={x / 1000 + " km"}
            tone={radius === x ? purple : ""}
            on={() => {
              reset();
              r(x);
            }}
          />
        ))}
      </View>
      <T>
        © OpenStreetMap contributors · Community listings may be incomplete.
        Search shares the recorded coordinates with Overpass.
      </T>
      <B
        label={status === "Searching…" ? status : "Search this area"}
        disabled={!p || status === "Searching…"}
        tone={purple}
        on={async () => {
          if (!p) return;
          list([]);
          set("Searching…");
          try {
            const a = await nearby(p, kind, radius);
            list(a);
            set(
              a.length
                ? "Straight-line distances"
                : "No matching listings. Try a wider radius.",
            );
          } catch {
            set("Search failed. Check your connection or try Maps.");
          }
        }}
      />
      <T>{status}</T>
      <B
        label="Search in Google Maps"
        on={() =>
          open(
            "https://www.google.com/maps/search/?api=1&query=" +
              kind +
              "+near+me",
          )
        }
      />
      {items.map((x, i) => (
        <Card key={i}>
          <T bold>
            {x.name} · {x.meters} m
          </T>
          <T>{x.address || x.latitude + ", " + x.longitude}</T>
          {!!x.phone && <T>Unverified listing · {x.phone}</T>}
          <B
            label="Directions"
            on={() =>
              open(
                "https://www.google.com/maps/dir/?api=1&destination=" +
                  x.latitude +
                  "," +
                  x.longitude,
              )
            }
          />
        </Card>
      ))}
    </>
  );
}
