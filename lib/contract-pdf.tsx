import path from "node:path";
import { Document, Font, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { dayMonth, formatPct, money, monthYear, type Locale } from "@/lib/format";

const FONT_DIR = path.join(process.cwd(), "assets", "fonts");
// Tajawal has whole, pre-built dotted letters. (Noto Kufi builds them from parts and
// react-pdf misplaces the dots in right-to-left text.)
Font.register({
  family: "Kufi",
  fonts: [
    { src: path.join(FONT_DIR, "Tajawal-Regular.ttf") },
    { src: path.join(FONT_DIR, "Tajawal-Bold.ttf"), fontWeight: 700 },
  ],
});
Font.registerHyphenationCallback((w) => [w]);

export interface ContractData {
  locale: Locale;
  memberName: string;
  phone: string;
  address: string;
  circleName: string;
  payoutAmount: number;
  months: number;
  slot: number;
  feePct: number;
  payoutDate: Date;
  paymentMethod: string;
  signedAt: Date;
  installments: { monthIndex: number; dueDate: Date; amount: number }[];
  contractId: string;
}

const C = { ink: "#2A1E17", terracotta: "#A63F1F", teal: "#1F5B5B", paper: "#FFF9EC", line: "#B79C7E", muted: "#6B5444" };

export async function renderContract(d: ContractData): Promise<Buffer> {
  const ar = d.locale === "ar";
  const dir = ar ? "row-reverse" : "row";
  const align = ar ? "right" : "left";
  const s = StyleSheet.create({
    page: { fontFamily: "Kufi", fontSize: 10, color: C.ink, backgroundColor: C.paper, padding: 36 },
    banner: { backgroundColor: C.ink, color: "#F3E6CF", fontSize: 8, padding: 6, textAlign: "center", marginBottom: 14 },
    brand: { fontSize: 26, fontWeight: 700, color: C.terracotta, textAlign: align },
    h1: { fontSize: 15, fontWeight: 700, marginTop: 4, marginBottom: 12, textAlign: align },
    box: { borderWidth: 2, borderColor: C.ink, padding: 10, marginBottom: 12 },
    row: { flexDirection: dir, justifyContent: "space-between", alignItems: "center", paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: C.line, borderBottomStyle: "dashed" },
    k: { color: C.muted },
    v: { fontWeight: 700 },
    p: { lineHeight: 1.8, textAlign: align, marginBottom: 6 },
    th: { flexDirection: dir, backgroundColor: "#EBD9B8", paddingVertical: 4, paddingHorizontal: 6, fontWeight: 700 },
    td: { flexDirection: dir, paddingVertical: 5, paddingHorizontal: 6, borderBottomWidth: 1, borderBottomColor: C.line },
    col: { flex: 1, textAlign: align },
    stamp: { position: "absolute", top: 40, [ar ? "left" : "right"]: 44, width: 72, height: 72, borderRadius: 36, borderWidth: 3, borderColor: C.teal, color: C.teal, textAlign: "center", paddingTop: 25, fontSize: 13, fontWeight: 700, transform: "rotate(-12deg)" },
    foot: { marginTop: 14, fontSize: 8, color: C.muted, textAlign: align },
  });

  const L = ar
    ? {
        banner: "نسخة تجريبية · مشروع بورتفوليو · العقد ده مش ملزم ومفيش فلوس حقيقية بتتحرك",
        brand: "جمعية",
        title: "عقد اشتراك في جمعية",
        member: "العضو",
        phone: "الموبايل",
        address: "العنوان",
        circle: "الجمعية",
        payout: "مبلغ القبض",
        months: "المدة",
        slot: "الدور",
        fee: "المصاريف / الخصم",
        payDate: "ميعاد القبض",
        method: "طريقة الدفع",
        signed: "اتمضى إلكترونيًا",
        sched: "جدول الأقساط",
        month: "الشهر",
        due: "الميعاد",
        amount: "المبلغ",
        total: "الإجمالي",
        terms: [
          "أوافق على دفع كل الأقساط في مواعيدها لحد آخر دورة.",
          "نسبة المصاريف أو الخصم ثابتة حسب دوري ومش هتتغير.",
          "لو اتأخرت، جمعية بتغطي نصيبي للأعضاء، وأنا بسدده مع غرامة تأخير، والتأخير بيأثر على تقييمي.",
          "أقدر أنسحب قبل أول قسط من غير مصاريف.",
        ],
        stamp: "اتمضى",
        months_: `${d.months} شهور`,
        free: "ببلاش",
      }
    : {
        banner: "Demo build · portfolio project · this contract is not binding and no real money moves",
        brand: "Gameya",
        title: "Circle membership contract",
        member: "Member",
        phone: "Mobile",
        address: "Address",
        circle: "Circle",
        payout: "Payout amount",
        months: "Duration",
        slot: "Turn",
        fee: "Fee / discount",
        payDate: "Payout date",
        method: "Payment method",
        signed: "Signed electronically",
        sched: "Installment schedule",
        month: "Month",
        due: "Due",
        amount: "Amount",
        total: "Total",
        terms: [
          "I agree to pay every installment on time until the final round.",
          "The fee or discount is fixed by my turn and will not change.",
          "If I'm late, Gameya covers my share for the members; I repay it with a late fee, and lateness affects my score.",
          "I may withdraw before the first installment at no cost.",
        ],
        stamp: "Signed",
        months_: `${d.months} months`,
        free: "Free",
      };

  // react-pdf drops the first glyph of an RTL run; a leading RLM keeps it.
  const T = ({ style, children }: { style?: import("@react-pdf/renderer").TextProps["style"]; children: string }) => (
    <Text style={style}>{ar && /[؀-ۿ]/.test(children) ? "‏" + children : children}</Text>
  );

  const total = d.installments.reduce((a, i) => a + i.amount, 0);
  const pair = (k: string, v: string) => (
    <View style={s.row}>
      <T style={s.k}>{k}</T>
      <T style={s.v}>{v}</T>
    </View>
  );

  const doc = (
    <Document title={`${L.title} — ${d.contractId}`} author="Gameya demo" language={d.locale}>
      <Page size="A4" style={s.page}>
        <T style={s.banner}>{L.banner}</T>
        <T style={s.brand}>{L.brand}</T>
        <T style={s.h1}>{L.title}</T>
        <T style={s.stamp}>{L.stamp}</T>
        <View style={s.box}>
          {pair(L.member, d.memberName)}
          {pair(L.phone, d.phone)}
          {pair(L.address, d.address || "—")}
          {pair(L.circle, d.circleName)}
          {pair(L.payout, money(d.payoutAmount, d.locale))}
          {pair(L.months, L.months_)}
          {pair(L.slot, String(d.slot))}
          {pair(L.fee, d.feePct === 0 ? L.free : formatPct(d.feePct, d.locale))}
          {pair(L.payDate, monthYear(d.payoutDate, d.locale))}
          {pair(L.method, d.paymentMethod)}
          {pair(L.signed, d.signedAt.toISOString().slice(0, 16).replace("T", " ") + " UTC")}
        </View>
        {L.terms.map((x, i) => (
          <T key={i} style={s.p}>
            {`${i + 1}. ${x}`}
          </T>
        ))}
        <T style={[s.h1, { marginTop: 8 }]}>{L.sched}</T>
        <View style={s.th}>
          <T style={s.col}>{L.month}</T>
          <T style={s.col}>{L.due}</T>
          <T style={s.col}>{L.amount}</T>
        </View>
        {d.installments.map((i) => (
          <View key={i.monthIndex} style={s.td}>
            <T style={s.col}>{String(i.monthIndex)}</T>
            <T style={s.col}>{dayMonth(i.dueDate, d.locale)}</T>
            <T style={s.col}>{money(i.amount, d.locale, i.amount % 100 ? 2 : 0)}</T>
          </View>
        ))}
        <View style={[s.td, { borderBottomWidth: 0 }]}>
          <T style={[s.col, { fontWeight: 700 }]}>{L.total}</T>
          <T style={s.col}> </T>
          <T style={[s.col, { fontWeight: 700 }]}>{money(total, d.locale, total % 100 ? 2 : 0)}</T>
        </View>
        <T style={s.foot}>{d.contractId}</T>
      </Page>
    </Document>
  );
  return renderToBuffer(doc);
}
