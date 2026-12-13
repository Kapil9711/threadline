import { useRouter } from "expo-router";
import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from "react-native-fluid-styles";
import {
  formatDueDate,
  guestCustomers,
  guestOrders,
} from "../features/guest/preview";
import { formattingLocales } from "../features/preferences/messages";
import { usePreferences } from "../features/preferences/Provider";
import { BarChart } from "../ui/BarChart";
import { BrandHeader, BrandMark } from "../ui/Brand";
import { Button, PreferenceError } from "../ui/Controls";
import { Screen } from "../ui/Screen";
import { Panel } from "../ui/Shop";

export default function GuestOverview() {
  const styles = useStyles();
  const router = useRouter();
  const { t, language } = usePreferences();

  return (
    <Screen centered={false}>
      <View
        style={styles.content}
      >
        <View
          style={styles.masthead}
        >
          <BrandMark />
          <Button kind="quiet" onPress={() => router.push("/preferences")}>
            {t("settings")}
          </Button>
        </View>
        <BrandHeader title={t("overview")} subtitle={t("guestPreview")} photo="guest" />
        <PreferenceError />
        <View style={styles.panels}>
          <Panel style={styles.ordersPanel}>
            <Text
              accessibilityRole="header"
              style={styles.sectionTitle}
            >
              {t("sampleOrders")}
            </Text>
            {guestOrders.map((order, index) => (
              <View
                key={order.id}
                style={styles.orderRow(index)}
              >
                <View
                  style={styles.orderHeading}
                >
                  <Text
                    style={styles.customerName}
                  >
                    {
                      guestCustomers.find(
                        (customer) => customer.id === order.customerId,
                      )?.name
                    }
                  </Text>
                  <Text
                    style={styles.statusBadge(order)}
                  >
                    {t(order.status)}
                  </Text>
                </View>
                <Text style={styles.orderMeta}>
                  {order.id} ·{" "}
                  {t("dueDate", {
                    date: formatDueDate(
                      order.dueDate,
                      formattingLocales[language],
                    ),
                  })}
                </Text>
              </View>
            ))}
          </Panel>
          <Panel style={styles.customersPanel}>
            <Text
              accessibilityRole="header"
              style={styles.sectionTitle}
            >
              {t("sampleCustomers")}
            </Text>
            {guestCustomers.map((customer) => (
              <Text key={customer.id} style={styles.customer}>
                {customer.name}
              </Text>
            ))}
          </Panel>
        </View>
        <BarChart
          title={t("sampleOrderStatus")}
          scale={guestOrders.length}
          format={new Intl.NumberFormat(formattingLocales[language])}
          bars={(
            ["orderReceived", "inProgress", "orderReady", "collected"] as const
          ).map((status) => ({
            label: t(status),
            value: guestOrders.filter((order) => order.status === status)
              .length,
          }))}
        />
        <Button
          kind="secondary"
          style={styles.exitButton}
          onPress={() => router.replace("/sign-in")}
        >
          {t("exitGuest")}
        </Button>
      </View>
    </Screen>
  );
}

function useStyles() {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => {
    const sheet = StyleSheet.create({
      orderCard: { borderRadius: r.ms(9) },
      alternateOrder: { backgroundColor: theme.colors.background },
      standardOrder: { backgroundColor: theme.colors.surface },
      content: { width: "100%", maxWidth: r.maxContentWidth, alignSelf: "center" },
      masthead: { flexWrap: "wrap" },
      ordersPanel: { flex: 2 },
      customerName: { flexShrink: 1 },
      customersPanel: { flex: 1 },
      exitButton: { alignSelf: "flex-start" },
    });
    return {
      content: [theme.styles.g3, sheet.content],
      masthead: [theme.styles.row, theme.styles.alignItems.center, theme.styles.justifyContent.spaceBetween, sheet.masthead],
      panels: [theme.styles.g3, !r.isCompact && theme.styles.row],
      ordersPanel: sheet.ordersPanel,
      sectionTitle: [theme.styles.H5, theme.styles.text.primary],
      orderRow: (index: number) => [theme.styles.p2, theme.styles.g1, sheet.orderCard, index % 2 ? sheet.alternateOrder : sheet.standardOrder],
      orderHeading: [theme.styles.row, theme.styles.justifyContent.spaceBetween, theme.styles.g2],
      customerName: [theme.styles.Text, theme.styles.text.primary, theme.styles.text.strong, sheet.customerName],
      statusBadge: (order: typeof guestOrders[number]) => ({
        color: theme.colors.text,
        fontSize: r.fs(11),
        padding: r.ms(6),
        borderRadius: r.ms(9),
        backgroundColor:
            order.status === "orderReady"
              ? theme.colors.readySurface
              : order.status === "inProgress"
                ? theme.colors.progressSurface
                : theme.colors.blush,
      }),
      orderMeta: [theme.styles.Text, theme.styles.text.muted],
      customersPanel: sheet.customersPanel,
      customer: theme.styles.Text,
      exitButton: sheet.exitButton,
    };
  }, [theme, r]);
}
