import { useState } from "react";
import { StatusBar } from "expo-status-bar";
import { StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { validatePreviewName } from "@schedule/shared-input";

export default function App() {
  const [name, setName] = useState("");
  const result = validatePreviewName(name);
  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.container}>
        <StatusBar style="dark" />
        <View style={styles.card}>
          <Text style={styles.brand}>SCHEDULE</Text>
          <Text style={styles.title}>共用輸入規則預覽</Text>
          <Text style={styles.description}>輸入測試名稱，確認手機與網頁得到相同結果。</Text>
          <TextInput
            accessibilityLabel="測試名稱"
            placeholder="輸入名稱"
            value={name}
            onChangeText={setName}
            style={styles.input}
          />
          <Text style={result.ok ? styles.success : styles.error}>
            {result.ok ? `有效：${result.value}` : result.message}
          </Text>
          <Text style={styles.note}>這是開發驗證畫面，不會儲存資料。</Text>
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f5f5f4",
    justifyContent: "center",
    padding: 24,
  },
  card: { padding: 24, borderRadius: 16, backgroundColor: "#fff", gap: 16 },
  brand: { fontSize: 12, fontWeight: "700", letterSpacing: 3, color: "#065f46" },
  title: { fontSize: 26, fontWeight: "700", color: "#1c1917" },
  description: { fontSize: 16, color: "#57534e" },
  input: { borderWidth: 1, borderColor: "#a8a29e", borderRadius: 8, padding: 12 },
  success: { color: "#047857" },
  error: { color: "#b91c1c" },
  note: { fontSize: 13, color: "#78716c" },
});
