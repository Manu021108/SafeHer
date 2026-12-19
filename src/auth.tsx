import React, { useState } from "react";
import { ScrollView, Alert } from "react-native";
import { useForm, Controller } from "react-hook-form";
import { z } from "zod";
import { ShieldCheck } from "lucide-react-native";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
} from "firebase/auth";
import { auth, enter } from "./data";
import { normalize } from "./core";
import { B, F, T, Card, s, purple, red, open } from "./ui";
export default function Gate() {
  const [page, set] = useState("Welcome"),
    [busy, wait] = useState(false);
  const { control, getValues, reset } = useForm({
    defaultValues: {
      name: "",
      email: "",
      phone: "",
      password: "",
      confirm: "",
    },
  });
  const register = page === "Register",
    forgot = page === "Reset password";
  async function submit() {
    if (!auth) return;
    const { name, email, phone, password, confirm } = getValues(),
      mail = email.trim();
    if (!z.string().email().safeParse(mail).success)
      throw Error("Enter a valid email address.");
    wait(true);
    try {
      if (forgot) {
        await sendPasswordResetEmail(auth, mail);
        Alert.alert("Check your inbox for a reset link.");
        set("Sign in");
        return;
      }
      if (register) {
        const number = normalize(phone);
        if (!name.trim() || password.length < 8 || password !== confirm)
          throw Error(
            "Enter your name and matching passwords of at least eight characters.",
          );
        const { user } = await createUserWithEmailAndPassword(
          auth,
          mail,
          password,
        );
        await enter(user.uid, name.trim(), number);
        await sendEmailVerification(user);
      } else {
        const { user } = await signInWithEmailAndPassword(auth, mail, password);
        await enter(user.uid);
      }
    } finally {
      wait(false);
    }
  }
  return (
    <ScrollView
      contentContainerStyle={[s.page, { paddingTop: 54 }]}
      keyboardShouldPersistTaps="handled"
    >
      <ShieldCheck color={purple} size={54} />
      <T bold size={34}>
        SafeHer
      </T>
      <T size={19}>Your Safety Companion</T>
      {page === "Welcome" || page === "Privacy" ? (
        <Card>
          <T bold size={23}>
            {page === "Welcome" ? "Build your circle" : "You control sharing"}
          </T>
          <T>
            {page === "Welcome"
              ? "Add up to five trusted people. SOS prepares a text. Review it and press Send in Messages."
              : "Location is optional. Anyone with a live link can see the latest position until you stop sharing or 30 minutes pass. SafeHer does not dispatch emergency services."}
          </T>
          {page === "Welcome" ? (
            <B label="Get started" tone={purple} on={() => set("Privacy")} />
          ) : (
            <>
              {auth ? (
                <B label="Sign in" tone={purple} on={() => set("Sign in")} />
              ) : (
                <T>
                  Firebase isn’t configured. Cloud accounts and live sharing are
                  unavailable.
                </T>
              )}
              <B
                label="Use this device only"
                on={() => enter("local", "Device user")}
              />
              <T>
                Local mode has no password. Anyone with access to this unlocked
                phone can open it.
              </T>
            </>
          )}
        </Card>
      ) : (
        <Card>
          <T bold size={22}>
            {page}
          </T>
          {(["name", "email", "phone", "password", "confirm"] as const).map(
            (name) =>
              (register ||
                name === "email" ||
                (!forgot && name === "password")) && (
                <Controller
                  key={name}
                  name={name}
                  control={control}
                  render={({ field }) => (
                    <F
                      label={
                        {
                          name: "Full name",
                          email: "Email",
                          phone: "Mobile",
                          password: "Password",
                          confirm: "Confirm password",
                        }[name]
                      }
                      value={field.value}
                      set={field.onChange}
                      secret={name === "password" || name === "confirm"}
                    />
                  )}
                />
              ),
          )}
          <B
            label={busy ? "Please wait…" : page}
            on={submit}
            disabled={busy}
            tone={purple}
          />
          {["Register", "Sign in", "Reset password", "Privacy"]
            .filter((x) => x !== page)
            .map((x) => (
              <B
                key={x}
                label={x}
                on={() => {
                  reset();
                  set(x);
                }}
              />
            ))}
        </Card>
      )}
      <B label="Open dialer · 112" tone={red} on={() => open("tel:112")} />
    </ScrollView>
  );
}
