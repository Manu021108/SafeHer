import React, { useState } from "react";
import { View } from "react-native";
import * as Contacts from "expo-contacts";
import * as SMS from "expo-sms";
import { change, useData, id } from "./data";
import { saveContact, type Person } from "./core";
import { Card, T, B, F, s, purple, confirm, open } from "./ui";
export default function People() {
  const list = useData().d.contacts;
  const [edit, set] = useState<Person | null>(null);
  const blank = () => ({
    id: id(),
    name: "",
    phone: "",
    relation: "",
    priority: list.length + 1,
    created: Date.now(),
  });
  if (edit)
    return (
      <Card>
        <T bold size={20}>
          Trusted contact
        </T>
        <B
          label="Allow contacts to choose a number"
          on={async () => {
            if (!(await Contacts.requestPermissionsAsync()).granted)
              throw Error("Contact access denied. Enter the number manually.");
            const c = await Contacts.presentContactPickerAsync();
            if (c)
              set({
                ...edit,
                name: c.name,
                phone: c.phoneNumbers?.[0]?.number || "",
              });
          }}
        />
        <F
          label="Full name"
          value={edit.name}
          set={(name) => set({ ...edit, name })}
        />
        <F
          label="Mobile number"
          value={edit.phone}
          set={(phone) => set({ ...edit, phone })}
        />
        <F
          label="Relationship"
          value={edit.relation}
          set={(relation) => set({ ...edit, relation })}
        />
        <T>Priority · 1 is primary</T>
        <View style={s.row}>
          {Array.from({ length: Math.min(5, list.length + 1) }, (_, i) => (
            <B
              key={i}
              label={String(i + 1)}
              tone={edit.priority === i + 1 ? purple : ""}
              on={() => set({ ...edit, priority: i + 1 })}
            />
          ))}
        </View>
        <B
          label="Save contact"
          tone={purple}
          on={() => {
            change({ contacts: saveContact(list, edit) });
            set(null);
          }}
        />
        <B label="Cancel" on={() => set(null)} />
      </Card>
    );
  return (
    <>
      <T>
        {list.length} of 5 trusted contacts · SOS includes everyone in priority
        order. A group SMS may reveal numbers.
      </T>
      <B
        label="+ Add trusted contact"
        on={() => set(blank())}
        disabled={list.length === 5}
        tone={purple}
      />
      {list.map((p, i) => (
        <Card key={p.id}>
          <T bold size={19}>
            {i === 0 ? "Primary · " : i + 1 + " · "}
            {p.name}
          </T>
          <T>
            {p.relation} {p.phone}
          </T>
          <View style={s.row}>
            <B label="Dial" on={() => open("tel:" + p.phone)} />
            <B
              label="Test SMS"
              on={() =>
                SMS.sendSMSAsync(
                  [p.phone],
                  "SafeHer TEST only. No emergency or action required.",
                )
              }
            />
            <B label="Edit" on={() => set(p)} />
            <B
              label="Remove"
              on={() =>
                confirm("Remove contact?", p.name, () =>
                  change(
                    {
                      contacts: list
                        .filter((x) => x.id !== p.id)
                        .map((x, j) => ({ ...x, priority: j + 1 })),
                    },
                    ["emergencyContacts/" + p.id],
                  ),
                )
              }
            />
          </View>
        </Card>
      ))}
    </>
  );
}
