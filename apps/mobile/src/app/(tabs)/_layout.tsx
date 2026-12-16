import { Tabs } from 'expo-router';
import { MessageSquare, User, Users } from 'lucide-react-native';
import { BRAND_COLORS } from '../../theme/colors';

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: BRAND_COLORS.biroBlue },
        headerTintColor: BRAND_COLORS.white,
        headerTitleStyle: { fontWeight: '700' },
        tabBarActiveTintColor: BRAND_COLORS.biroBlue,
        tabBarInactiveTintColor: BRAND_COLORS.muted,
        tabBarStyle: { backgroundColor: BRAND_COLORS.white, borderTopColor: BRAND_COLORS.border },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'ChatMe',
          tabBarLabel: 'Chats',
          tabBarIcon: ({ color, size }) => <MessageSquare color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="contacts"
        options={{
          title: 'Contacts',
          tabBarLabel: 'Contacts',
          tabBarIcon: ({ color, size }) => <Users color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarLabel: 'Profile',
          tabBarIcon: ({ color, size }) => <User color={color} size={size} />,
        }}
      />
    </Tabs>
  );
}
