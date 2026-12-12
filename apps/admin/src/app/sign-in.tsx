import { Redirect, useRouter } from "expo-router";
import { type ComponentRef, useRef, useState } from "react";
import {
  ImageBackground,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { useStore } from "zustand";
import { useSignIn } from "../features/auth/queries";
import { authStore } from "../features/auth/store";
import { useSession } from "../features/auth/use-session";
import { validateSignIn } from "../features/auth/validation";
import { usePreferences } from "../features/preferences/Provider";
import { Button, LanguageSwitch, PreferenceError } from "../ui/Controls";
import { ApiFeedback } from "../ui/ApiState";
import { BrandMark } from "../ui/Brand";
import { Copy, Heading, Screen } from "../ui/Screen";
import { Field } from "../ui/Shop";
import { color } from "../ui/theme";

type Role = "admin" | "client";

export default function SignIn() {
  const router = useRouter();
  const { width, fontScale } = useWindowDimensions();
  const wide = width >= 800 && fontScale < 1.4;
  const { ready, t } = usePreferences();
  const [role, setRole] = useState<Role>("admin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const login = useSignIn();
  const { session } = useSession();
  const expired = useStore(authStore, (state) => state.expired);
  const emailInput = useRef<ComponentRef<typeof TextInput>>(null);
  const passwordInput = useRef<ComponentRef<typeof TextInput>>(null);
  const errors = validateSignIn(email, password);

  function submit() {
    setSubmitted(true);
    if (errors.email) emailInput.current?.focus();
    else if (errors.password) passwordInput.current?.focus();
    else login.submit({ email: email.trim(), password, role });
  }

  if (session)
    return (
      <Redirect
        href={session.account.role === "admin" ? "/dashboard" : "/orders"}
      />
    );

  return (
    <Screen keyboardAvoiding>
      <View style={[styles.shell, wide && styles.wide]}>
        {wide && (
          <ImageBackground
            aria-hidden
            source={require("../../assets/onboarding/welcome.jpg")}
            style={styles.artwork}
            imageStyle={styles.artworkImage}
          />
        )}
        <View style={styles.content}>
          <View style={styles.top}>
            <BrandMark />
            <Button
              kind="quiet"
              disabled={login.isPending}
              onPress={() => router.push("/settings")}
            >
              {t("settings")}
            </Button>
          </View>
          {ready ? (
            <LanguageSwitch />
          ) : (
            <View
              accessible
              accessibilityRole="progressbar"
              accessibilityLabel={t("loading")}
              style={styles.skeleton}
            />
          )}
          <Heading>{t("signIn")}</Heading>
          <Copy>{t("signInHelp")}</Copy>
          <Button
            kind="secondary"
            disabled={login.isPending}
            onPress={() => router.replace("/overview")}
          >
            {t("continueAsGuest")}
          </Button>
          <View style={styles.roles}>
            {(["admin", "client"] as const).map((item) => (
              <Button
                key={item}
                kind="secondary"
                selected={role === item}
                disabled={login.isPending}
                onPress={() => {
                  setRole(item);
                  login.reset();
                }}
              >
                {t(item)}
              </Button>
            ))}
          </View>
          <Field
            ref={emailInput}
            label={t("email")}
            error={submitted && errors.email ? t("invalidEmail") : undefined}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            autoComplete="email"
            editable={!login.isPending}
            value={email}
            onChangeText={(value) => {
              setEmail(value);
              login.reset();
            }}
            returnKeyType="next"
            onSubmitEditing={() => passwordInput.current?.focus()}
          />
          <Field
            ref={passwordInput}
            label={t("password")}
            error={
              submitted && errors.password ? t("missingPassword") : undefined
            }
            secureTextEntry={!visible}
            autoCapitalize="none"
            autoComplete="current-password"
            value={password}
            editable={!login.isPending}
            onChangeText={(value) => {
              setPassword(value);
              login.reset();
            }}
            returnKeyType="go"
            onSubmitEditing={submit}
          />
          <View style={styles.roles}>
            <Button kind="quiet" onPress={() => setVisible(!visible)}>
              {t(visible ? "hidePassword" : "showPassword")}
            </Button>
          </View>
          {expired && !login.error && (
            <Text accessibilityRole="alert" style={styles.error}>
              {t("sessionExpired")}
            </Text>
          )}
          <ApiFeedback error={login.error} />
          <PreferenceError />
          <Button onPress={submit} disabled={login.isPending}>
            {t(login.isPending ? "signingIn" : "signIn")}
          </Button>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  shell: { width: "100%", maxWidth: 480, alignSelf: "center" },
  wide: {
    maxWidth: 1040,
    flexDirection: "row",
    gap: 12,
    alignItems: "stretch",
  },
  artwork: {
    flex: 1,
    minWidth: 0,
    backgroundColor: color.plum,
    borderRadius: 24,
    overflow: "hidden",
  },
  artworkImage: { borderRadius: 24 },
  content: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 440,
    padding: 20,
    borderWidth: 1,
    borderColor: color.line,
    borderRadius: 24,
    backgroundColor: color.surface,
    gap: 13,
  },
  top: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
  },
  roles: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  error: { color: color.danger },
  skeleton: {
    width: 160,
    height: 48,
    borderRadius: 12,
    backgroundColor: color.rose,
  },
});
