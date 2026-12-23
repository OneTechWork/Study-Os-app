import React from "react";
import { Redirect, Tabs } from "expo-router";
import { FloatingTabBar } from "@/components/navigation/FloatingTabBar";
import { useAuth } from "@/context/AuthContext";
import { colors } from "@/theme/tokens";

export default function TabsLayout() {
  const { initializing, session, isInstituteAccount } = useAuth();

  if (!initializing && !session) {
    return <Redirect href="/(auth)/login" />;
  }
  if (!initializing && isInstituteAccount) {
    return <Redirect href="/institute-blocked" />;
  }

  return (
    <Tabs
      tabBar={(props) => <FloatingTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.canvas },
        animation: "fade",
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Home" }} />
      <Tabs.Screen name="tasks" options={{ title: "Tasks" }} />
      <Tabs.Screen name="focus" options={{ title: "Focus" }} />
      <Tabs.Screen name="timetable" options={{ title: "Schedule" }} />
      <Tabs.Screen name="hub" options={{ title: "Hub" }} />
    </Tabs>
  );
}
