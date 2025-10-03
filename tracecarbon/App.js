// App.js — TraceCarbon (3-step Demo, chatbot echoes current inputs)
// Key change: chatbot lines are generated from CURRENT field values at play time.

import React, { useMemo, useState } from "react";
import {
  SafeAreaView,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
} from "react-native";
import Svg, { Rect, Path, Defs, LinearGradient, Stop } from "react-native-svg";

/* ------------------ Demo emission factors ------------------ */
const FACTORS = {
  gridElectricity: 0.82, // kgCO2e per kWh (DEMO)
  truck: 0.1,            // kgCO2e per tonne-km (DEMO)
  rail: 0.02,            // kgCO2e per tonne-km (DEMO)
};

/* ------------------ Logo (inline SVG) ------------------ */
const Logo = ({ size = 56 }) => (
  <Svg width={size} height={size} viewBox="0 0 512 512">
    <Defs>
      <LinearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <Stop offset="0%" stopColor="#22c55e" />
        <Stop offset="100%" stopColor="#16a34a" />
      </LinearGradient>
    </Defs>
    <Rect x="32" y="32" width="448" height="448" rx="96" fill="url(#g)" />
    <Path
      d="M340 168c-29-26-64-40-100-40-93 0-168 75-168 168s75 168 168 168c36 0 71-14 100-40l-34-34c-19 17-43 26-66 26-70 0-126-56-126-126s56-126 126-126c23 0 47 9 66 26l34-26z"
      fill="#fff"
      opacity="0.96"
    />
    <Path d="M228 274l-36 36 32 32 116-116-32-32-84 84z" fill="#fff" />
  </Svg>
);

/* --------- Chat turn generator (reads current inputs on click) --------- */
function getTurn(index, { product, massTonne, kwh }) {
  const p = (product || "").trim() || "Steel Coil A";
  const m = (massTonne || "").trim() || "1";
  const e = (kwh || "").trim() || "0";

  if (index === 0) {
    return {
      userText: `Create a new product: ${p}, mass ${m} tonne.`,
      botText: `Done. I’ve set Product = ${p} and Mass = ${m} tonne.`,
      apply: (state) => state, // do not overwrite fields; just confirm
    };
  }
  if (index === 1) {
    return {
      userText: `Add electricity use: ${e} kWh.`,
      botText: `Captured. Electricity = ${e} kWh.`,
      apply: (state) => state,
    };
  }
  if (index === 2) {
    const summary = `Summary: ${p}, ${m} tonne, ${e} kWh. You can proceed to Transport.`;
    return {
      userText: "Summarize Step 1 and get me ready for transport.",
      botText: summary,
      apply: (state) => ({ ...state, readyToNext: true }),
    };
  }
  return null;
}

export default function App() {
  const [step, setStep] = useState(1);

  // Step 1 fields (editable; chatbot reads from these)
  const [product, setProduct] = useState("Steel Coil A");
  const [massTonne, setMassTonne] = useState("1");
  const [kwh, setKwh] = useState("950");
  const [note, setNote] = useState("");

  // Step 1 chat state
  const [chat, setChat] = useState([
    { role: "system", text: "Welcome to TraceCarbon — Scan • Compute • Comply." },
    { role: "system", text: "Step 1: Use the chatbot below or edit fields directly, then proceed." },
  ]);
  const [turnIndex, setTurnIndex] = useState(0);
  const [readyToNext, setReadyToNext] = useState(false);
  const [justCompletedStep1, setJustCompletedStep1] = useState(false);

  // Step 2 inputs
  const [truckKm, setTruckKm] = useState("120");
  const [railKm, setRailKm] = useState("45");

  // Validate steps
  const validStep1 = useMemo(() => {
    const t = Number(massTonne);
    const e = Number(kwh);
    return product.trim().length > 0 && t > 0 && e >= 0;
  }, [product, massTonne, kwh]);

  const validStep2 = useMemo(() => {
    const tkm = Number(truckKm);
    const rkm = Number(railKm);
    return tkm >= 0 && rkm >= 0;
  }, [truckKm, railKm]);

  // Compute PCF
  const result = useMemo(() => {
    const m = Number(massTonne) || 0;
    const e = Number(kwh) || 0;
    const tkm = Number(truckKm) || 0;
    const rkm = Number(railKm) || 0;

    const electricity = e * FACTORS.gridElectricity;
    const truck = tkm * FACTORS.truck * m;
    const rail = rkm * FACTORS.rail * m;
    const totalKg = electricity + truck + rail;
    const perTonne = m > 0 ? totalKg / m : 0;

    return {
      electricityKg: electricity,
      truckKg: truck,
      railKg: rail,
      totalKg,
      perTonneKg: perTonne,
      perTonneTons: perTonne / 1000,
    };
  }, [massTonne, kwh, truckKm, railKm]);

  /* ----------- Chatbot handler for Step 1 (now dynamic) ----------- */
  const playNextTurn = () => {
    if (turnIndex > 2) {
      setChat((prev) => [
        ...prev,
        { role: "bot", text: "We already completed the three scripted steps. You can proceed!" },
      ]);
      return;
    }

    const t = getTurn(turnIndex, { product, massTonne, kwh });
    // append user line based on CURRENT inputs
    setChat((prev) => [...prev, { role: "user", text: t.userText }]);

    setTimeout(() => {
      // apply effects (only turns 3 sets readyToNext)
      const next = t.apply({ product, massTonne, kwh, readyToNext });
      if (next.readyToNext && !readyToNext) setReadyToNext(true);

      // append bot line based on CURRENT inputs
      setChat((prev) => [...prev, { role: "bot", text: t.botText }]);
      setTurnIndex((i) => i + 1);
    }, 250);
  };

  const onCompleteStep1 = () => {
    Alert.alert(
      "Nice!",
      "Step 1 looks good. I’ve saved your basics.\nNext, add Transport distances.",
      [{ text: "OK" }]
    );
    setJustCompletedStep1(true);
    setStep(2);
  };

  const onGeneratePacket = () => {
    const summary = [
      `Product: ${product}`,
      `Mass: ${massTonne} tonne`,
      `Electricity: ${kwh} kWh × 0.82 = ${result.electricityKg.toFixed(1)} kgCO₂e`,
      `Truck: ${truckKm} km × 0.1 × ${massTonne} t = ${result.truckKg.toFixed(1)} kgCO₂e`,
      `Rail: ${railKm} km × 0.02 × ${massTonne} t = ${result.railKg.toFixed(1)} kgCO₂e`,
      `----------------------------------------`,
      `Total: ${result.totalKg.toFixed(1)} kg CO₂e`,
      `PCF: ${result.perTonneKg.toFixed(1)} kg CO₂e per tonne`,
      `      (${result.perTonneTons.toFixed(3)} t CO₂e per tonne)`,
      note ? `Note: ${note}` : null,
      ``,
      `Factors: Grid 0.82; Truck 0.1; Rail 0.02 (demo v1.0)`,
      `Method: activity × factor; distances from waybill;`,
      `        rounded to 1 decimal for demo`,
    ]
      .filter(Boolean)
      .join("\n");

    Alert.alert("CBAM Packet (Mock)", summary);
  };

  const StepIndicator = () => (
    <View style={styles.stepper}>
      <StepDot n={1} active={step === 1} label="Basics" />
      <Divider />
      <StepDot n={2} active={step === 2} label="Transport" />
      <Divider />
      <StepDot n={3} active={step === 3} label="Review" />
    </View>
  );

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        {/* Header */}
        <View style={styles.headerRow}>
          <Logo size={56} />
          <View>
            <Text style={styles.header}>TraceCarbon</Text>
            <Text style={styles.subheader}>Scan • Compute • Comply.</Text>
          </View>
        </View>

        <View style={styles.strip}>
          <Text style={styles.stripTxt}>
            Goal: Generate a shipment-level Product Carbon Footprint (PCF) and a mock CBAM packet.
          </Text>
        </View>

        <StepIndicator />

        {justCompletedStep1 && step === 2 && (
          <View style={styles.banner}>
            <Text style={styles.bannerTxt}>✅ Basics saved. Add transport distances, then review your PCF.</Text>
          </View>
        )}

        {/* ---------------- Step 1 ---------------- */}
        {step === 1 && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Step 1 — Basics (Scripted Chatbot)</Text>

            <Instruction text="Tap 'Play next' three times to auto-generate messages using your CURRENT inputs. You may also edit fields directly." />

            <View style={styles.chatBox}>
              {chat.map((m, idx) => (
                <View
                  key={idx}
                  style={[
                    styles.msg,
                    m.role === "user"
                      ? styles.userMsg
                      : m.role === "bot"
                      ? styles.botMsg
                      : styles.sysMsg,
                  ]}
                >
                  <Text style={styles.msgRole}>{m.role.toUpperCase()}</Text>
                  <Text style={styles.msgText}>{m.text}</Text>
                </View>
              ))}
            </View>

            <View style={styles.row}>
              <TouchableOpacity style={[styles.btn, styles.btnPrimary]} onPress={playNextTurn}>
                <Text style={styles.btnPrimaryTxt}>Play next</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.btn, styles.btnGhost]}
                onPress={() => {
                  setChat([
                    { role: "system", text: "Welcome to TraceCarbon — Scan • Compute • Comply." },
                    { role: "system", text: "Step 1: Use the chatbot below or edit fields directly, then proceed." },
                  ]);
                  setTurnIndex(0);
                  setReadyToNext(false);
                }}
              >
                <Text style={styles.btnGhostTxt}>Reset chat</Text>
              </TouchableOpacity>
            </View>

            {/* Direct editors */}
            <Field label="Product name">
              <TextInput
                value={product}
                onChangeText={setProduct}
                placeholder="e.g., Steel Coil A"
                style={styles.input}
              />
            </Field>

            <Field label="Shipment mass (tonne)">
              <TextInput
                value={massTonne}
                onChangeText={setMassTonne}
                keyboardType="numeric"
                placeholder="e.g., 1"
                style={styles.input}
              />
            </Field>

            <Field label="Electricity used (kWh)">
              <TextInput
                value={kwh}
                onChangeText={setKwh}
                keyboardType="numeric"
                placeholder="e.g., 950"
                style={styles.input}
              />
            </Field>

            <Hint text="Try changing mass or kWh above, then hit 'Play next' — the chat will echo the new values." />

            <View style={styles.row}>
              <TouchableOpacity
                style={[styles.btn, validStep1 ? styles.btnPrimary : styles.btnDisabled]}
                disabled={!validStep1 || !readyToNext}
                onPress={onCompleteStep1}
              >
                <Text style={styles.btnPrimaryTxt}>
                  {readyToNext ? "Next: Transport →" : "Complete the 3 chat steps to continue"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* ---------------- Step 2 ---------------- */}
        {step === 2 && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Step 2 — Transport</Text>

            <Instruction text="Enter truck and rail distances in km (from waybill). You can go back to edit basics." />

            <Field label="Truck distance (km)">
              <TextInput
                value={truckKm}
                onChangeText={setTruckKm}
                keyboardType="numeric"
                placeholder="e.g., 120"
                style={styles.input}
              />
            </Field>

            <Field label="Rail distance (km)">
              <TextInput
                value={railKm}
                onChangeText={setRailKm}
                keyboardType="numeric"
                placeholder="e.g., 45"
                style={styles.input}
              />
            </Field>

            <Hint text="Assumption: Truck 0.1; Rail 0.02 kgCO₂e per tonne-km (demo factors)." />

            <View style={styles.row}>
              <TouchableOpacity style={[styles.btn, styles.btnGhost]} onPress={() => setStep(1)}>
                <Text style={styles.btnGhostTxt}>← Back</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.btn, validStep2 ? styles.btnPrimary : styles.btnDisabled]}
                disabled={!validStep2}
                onPress={() => setStep(3)}
              >
                <Text style={styles.btnPrimaryTxt}>Next: Review →</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* ---------------- Step 3 ---------------- */}
        {step === 3 && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Step 3 — Review & Packet</Text>

            <Instruction text="Review totals below. Add an optional note, then tap Generate Packet (Mock)." />

            <View style={styles.summaryBox}>
              <Row label="Product" value={product} />
              <Row label="Mass (tonne)" value={massTonne} />
              <Row label="Electricity (kWh)" value={kwh} />
              <Row label="Truck (km)" value={truckKm} />
              <Row label="Rail (km)" value={railKm} />
              <Row label="Total (kg CO₂e)" value={result.totalKg.toFixed(1)} />
              <Row label="PCF (kg CO₂e / tonne)" value={result.perTonneKg.toFixed(1)} />
              <Row label="PCF (t CO₂e / tonne)" value={result.perTonneTons.toFixed(3)} />
            </View>

            <Field label="Optional note (evidence/method)">
              <TextInput
                value={note}
                onChangeText={setNote}
                placeholder="e.g., Distances from waybill; grid factor per demo"
                style={[styles.input, { height: 60 }]}
                multiline
              />
            </Field>

            <View style={styles.row}>
              <TouchableOpacity style={[styles.btn, styles.btnGhost]} onPress={() => setStep(2)}>
                <Text style={styles.btnGhostTxt}>← Edit transport</Text>
              </TouchableOpacity>

              <TouchableOpacity style={[styles.btn, styles.btnPrimary]} onPress={onGeneratePacket}>
                <Text style={styles.btnPrimaryTxt}>Generate Packet (Mock)</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.meta}>
              <Text style={styles.metaHdr}>Assumptions</Text>
              <Text style={styles.metaTxt}>• Electricity factor: 0.82 kgCO₂e/kWh (demo)</Text>
              <Text style={styles.metaTxt}>• Truck: 0.1; Rail: 0.02 kgCO₂e per tonne-km (demo)</Text>
              <Text style={styles.metaTxt}>• Values and outputs for demonstration only</Text>
            </View>

            <Text style={styles.ethics}>
              Demo only—no real data stored; factors and results are mocked for teaching.
            </Text>
          </View>
        )}

        <Text style={styles.cite}>
          Reference: Times of India (2025). EU CBAM challenge—GTRI warns of trade hit; urges India to fast-track carbon scheme.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

/* ------------------ UI helpers ------------------ */
const Instruction = ({ text }) => (
  <View style={styles.instruction}>
    <Text style={styles.instructionTxt}>{text}</Text>
  </View>
);

const Field = ({ label, children }) => (
  <View style={{ marginBottom: 12 }}>
    <Text style={styles.label}>{label}</Text>
    {children}
  </View>
);

const Row = ({ label, value }) => (
  <View style={styles.rowLine}>
    <Text style={styles.rowLabel}>{label}</Text>
    <Text style={styles.rowValue}>{String(value)}</Text>
  </View>
);

const Hint = ({ text }) => (
  <View style={styles.hintBox}>
    <Text style={styles.hintTxt}>{text}</Text>
  </View>
);

const Divider = () => <View style={{ width: 16, height: 2, backgroundColor: "#1f2937", opacity: 0.3 }} />;

const StepDot = ({ n, active, label }) => (
  <View style={styles.stepDotWrap}>
    <View style={[styles.dot, active ? styles.dotActive : styles.dotIdle]}>
      <Text style={styles.dotTxt}>{n}</Text>
    </View>
    <Text style={[styles.dotLbl, active ? styles.dotLblActive : null]}>{label}</Text>
  </View>
);

/* ------------------ Styles ------------------ */
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#0b1220" },
  container: { padding: 16, gap: 12 },

  headerRow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 6 },
  header: { color: "#e2e8f0", fontSize: 24, fontWeight: "800", letterSpacing: 0.3 },
  subheader: { color: "#94a3b8", marginTop: 2 },

  strip: { backgroundColor: "#12233a", padding: 10, borderRadius: 10, borderWidth: 1, borderColor: "#1f3b63" },
  stripTxt: { color: "#cbd5e1", textAlign: "center" },

  stepper: { flexDirection: "row", alignItems: "center", justifyContent: "center", marginVertical: 8 },
  stepDotWrap: { alignItems: "center" },
  dot: { width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center", borderWidth: 2 },
  dotActive: { backgroundColor: "#22c55e", borderColor: "#16a34a" },
  dotIdle: { backgroundColor: "transparent", borderColor: "#334155" },
  dotTxt: { color: "#0b1220", fontWeight: "800" },
  dotLbl: { color: "#94a3b8", marginTop: 6, fontSize: 12 },
  dotLblActive: { color: "#e2e8f0", fontWeight: "700" },

  banner: { backgroundColor: "#052e16", borderColor: "#14532d", borderWidth: 1, padding: 10, borderRadius: 10 },
  bannerTxt: { color: "#d1fae5", textAlign: "center", fontWeight: "700" },

  card: { backgroundColor: "#0f1a2b", padding: 14, borderRadius: 12, borderWidth: 1, borderColor: "#1f3b63" },
  cardTitle: { color: "#e2e8f0", fontWeight: "800", marginBottom: 10 },

  instruction: { backgroundColor: "#0b1a2f", borderWidth: 1, borderColor: "#1f3b63", padding: 10, borderRadius: 10, marginBottom: 10 },
  instructionTxt: { color: "#cbd5e1" },

  chatBox: { backgroundColor: "#0b1a2f", minHeight: 120, borderRadius: 10, padding: 10, borderWidth: 1, borderColor: "#1f3b63", marginBottom: 10 },
  msg: { marginVertical: 6, padding: 8, borderRadius: 6 },
  sysMsg: { backgroundColor: "#091222", borderWidth: 1, borderColor: "#1f3b63" },
  userMsg: { backgroundColor: "#12233a", borderWidth: 1, borderColor: "#1f3b63" },
  botMsg: { backgroundColor: "#0b233d", borderWidth: 1, borderColor: "#1f3b63" },
  msgRole: { color: "#93c5fd", fontSize: 11, marginBottom: 2 },
  msgText: { color: "#cbd5e1" },

  label: { color: "#cbd5e1", marginBottom: 6 },
  input: { backgroundColor: "#0b1a2f", borderWidth: 1, borderColor: "#1f3b63", color: "#e2e8f0", borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10 },

  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 10, marginTop: 10, flexWrap: "wrap" },
  btn: { paddingVertical: 12, paddingHorizontal: 14, borderRadius: 10 },
  btnPrimary: { backgroundColor: "#22c55e" },
  btnDisabled: { backgroundColor: "#1f3b63" },
  btnGhost: { backgroundColor: "transparent", borderWidth: 1, borderColor: "#1f3b63" },
  btnPrimaryTxt: { color: "#052e16", fontWeight: "800" },
  btnGhostTxt: { color: "#93c5fd", fontWeight: "700" },

  summaryBox: { backgroundColor: "#0b1a2f", borderWidth: 1, borderColor: "#1f3b63", borderRadius: 10, padding: 12, marginBottom: 10 },
  rowLine: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: "#1f3b63" },
  rowLabel: { color: "#94a3b8" },
  rowValue: { color: "#e2e8f0", fontWeight: "700" },

  hintBox: { backgroundColor: "#0b1a2f", borderWidth: 1, borderColor: "#1f3b63", padding: 10, borderRadius: 10, marginTop: 8 },
  hintTxt: { color: "#94a3b8" },

  meta: { marginTop: 12, backgroundColor: "#0b1a2f", borderWidth: 1, borderColor: "#1f3b63", padding: 10, borderRadius: 10 },
  metaHdr: { color: "#e2e8f0", fontWeight: "800", marginBottom: 4 },
  metaTxt: { color: "#cbd5e1", marginTop: 2 },
  ethics: { color: "#94a3b8", marginTop: 10, fontStyle: "italic" },

  cite: { color: "#94a3b8", marginTop: 10, fontSize: 12, textAlign: "center" },
});
