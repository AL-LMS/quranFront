const persianNumber = new Intl.NumberFormat("fa-IR", { maximumFractionDigits: 2 });

export default function ScoreValue({ value, max = 20, label = "نمره" }) {
  if (value == null) return <span className="al-score-value">{label}: —</span>;
  return <span className="al-score-value" dir="rtl">
    {label}: <bdi dir="rtl">{persianNumber.format(Number(value))} از {persianNumber.format(Number(max))}</bdi>
  </span>;
}
