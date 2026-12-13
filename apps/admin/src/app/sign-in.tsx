import { Redirect, useRouter } from "expo-router";
import { type ComponentRef, useId, useMemo, useRef, useState } from 'react';
import {
  Image, StyleSheet, Text,
  TextInput,
  useWindowDimensions,
  View
} from 'react-native';
import { useResponsive, useTheme } from "react-native-fluid-styles";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { useStore } from "zustand";
import { useSignIn } from "../features/auth/queries";
import { authStore } from "../features/auth/session";
import { useSession } from "../features/auth/use-session";
import { validateSignIn } from "../features/auth/validation";
import { usePreferences } from "../features/preferences/Provider";
import { ApiFeedback, LoadingRows } from "../ui/ApiState";
import { BrandMark } from "../ui/Brand";
import { Button, LanguageSwitch, PreferenceError } from "../ui/Controls";
import { Copy, Heading, KeyboardAwareScreen } from "../ui/Screen";
import { Field } from "../ui/Shop";

type Role = "admin" | "client";

const signInPhoto = require("../../assets/studio/sign-in-atelier.jpg");

export default function SignIn() {
  const router = useRouter();
  const { fontScale } = useWindowDimensions();
  const r = useResponsive();
  const wide = !r.isCompact && fontScale < 1.4;
  const styles = useStyles({ wide });
  const gradient = useId().replace(/[^a-zA-Z0-9]/g, "");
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
    <KeyboardAwareScreen centered={wide} edgeToEdge={false}>
      <View
        style={styles.layout}
      >
        <View style={styles.artworkPanel}>
          <View aria-hidden pointerEvents="none" style={styles.artworkLayer}>
            <Image
              accessible={false}
              source={signInPhoto}
              resizeMode="cover"
              style={styles.artwork}
            />
            <Svg width="100%" height="100%" style={styles.artworkLayer}>
              <Defs>
                <LinearGradient id={gradient} x1="0%" y1="0%" x2="0%" y2="100%">
                  <Stop offset="0%" stopColor={styles.artworkTint} stopOpacity={0.96} />
                  <Stop offset="25%" stopColor={styles.artworkTint} stopOpacity={0.88} />
                  <Stop offset="70%" stopColor={styles.artworkTint} stopOpacity={0} />
                </LinearGradient>
              </Defs>
              <Rect width="100%" height="100%" fill={`url(#${gradient})`} />
            </Svg>
          </View>
          <BrandMark inverse />
        </View>
        <View
          style={styles.form}
        >
          {ready ? <LanguageSwitch /> : <LoadingRows count={1} />}
          <View style={styles.heading}>
            <Heading>{t("signIn")}</Heading>
            <Copy>{t("signInHelp")}</Copy>
          </View>
          <View style={styles.roleOptions}>
            {(["admin", "client"] as const).map((item) => (
              <Button
                key={item}
                kind="secondary"
                style={styles.roleButton}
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
            placeholder="you@example.com"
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
            placeholder={t("missingPassword")}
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
          <View style={styles.passwordAction}>
            <Button kind="quiet" onPress={() => setVisible(!visible)}>
              {t(visible ? "hidePassword" : "showPassword")}
            </Button>
          </View>
          {expired && !login.error && (
            <Text
              accessibilityRole="alert"
              style={styles.error}
            >
              {t("sessionExpired")}
            </Text>
          )}
          <ApiFeedback error={login.error} />
          <PreferenceError />
          <Button onPress={submit} disabled={login.isPending}>
            {t(login.isPending ? "signingIn" : "signIn")}
          </Button>
          <View
            style={styles.footer}
          >
            <Button
              kind="quiet"
              onPress={() => router.replace("/overview")}
              disabled={login.isPending}
            >
              {t("continueAsGuest")}
            </Button>
            <Button
              kind="quiet"
              onPress={() => router.push("/preferences")}
              disabled={login.isPending}
            >
              {t("settings")}
            </Button>
          </View>
        </View>
      </View>
    </KeyboardAwareScreen>
  );
}

function useStyles({ wide }: { wide: boolean }) {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => {
    const { padding, radius, spacing } = r.tokens;
    const sheet = StyleSheet.create({
      layout: {
        width: "100%",
        maxWidth: wide ? 960 : 520,
        alignSelf: "center",
        flexDirection: wide ? "row" : "column",
        gap: wide ? 0 : spacing.lg,
        borderRadius: wide ? radius.xl : 0,
        overflow: wide ? "hidden" : "visible",
        borderWidth: wide ? 1 : 0,
        borderColor: theme.colors.border,
        backgroundColor: wide ? theme.colors.surface : "transparent",
      },
      artworkPanel: {
        flex: wide ? 0.44 : undefined,
        minHeight: wide ? r.mvs(460) : r.ms(148),
        backgroundColor: theme.colors.brandBackdrop,
        padding: wide ? padding["2xl"] : padding.lg,
        borderRadius: wide ? 0 : radius.xl,
        overflow: "hidden",
      },
      artwork: {
        width: "100%",
        height: "100%",
      },
      form: {
        flex: wide ? 0.56 : undefined,
        minWidth: 0,
        padding: wide ? padding["3xl"] : 0,
        backgroundColor: wide ? theme.colors.surface : undefined,
        gap: spacing.md,
        justifyContent: wide ? "center" : undefined,
      },
      roleButton: { flex: 1 },
      passwordAction: { alignSelf: "flex-start" },
      footer: { flexWrap: "wrap" },
    });
    return {
      layout: sheet.layout,
      artworkPanel: sheet.artworkPanel,
      artwork: sheet.artwork,
      artworkLayer: StyleSheet.absoluteFill,
      artworkTint: theme.colors.brandBackdrop,
      form: sheet.form,
      heading: theme.styles.g1,
      roleOptions: [theme.styles.row, theme.styles.g2],
      roleButton: sheet.roleButton,
      passwordAction: sheet.passwordAction,
      error: [theme.styles.Text, theme.styles.text.danger],
      footer: [theme.styles.row, theme.styles.g2, sheet.footer],
    };
  }, [theme, r, wide]);
}
