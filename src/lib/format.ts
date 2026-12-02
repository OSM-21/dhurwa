// تنسيق الأرقام والتواريخ بالعربية (أرقام لاتينية لسهولة القراءة في الجداول)
const moneyFmt = new Intl.NumberFormat("ar-SA-u-nu-latn", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const numFmt = new Intl.NumberFormat("ar-SA-u-nu-latn");
const dateFmt = new Intl.DateTimeFormat("ar-SA-u-nu-latn-ca-gregory", { dateStyle: "medium", timeZone: "Asia/Riyadh" });
const dateTimeFmt = new Intl.DateTimeFormat("ar-SA-u-nu-latn-ca-gregory", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Riyadh",
});
const monthFmt = new Intl.DateTimeFormat("ar-SA-u-nu-latn-ca-gregory", { month: "long", year: "numeric", timeZone: "Asia/Riyadh" });

export const money = (n: number | string | null | undefined) => `${moneyFmt.format(Number(n ?? 0))} ر.س`;
export const num = (n: number | string | null | undefined) => numFmt.format(Number(n ?? 0));
export const date = (d: Date | string | null | undefined) => (d ? dateFmt.format(new Date(d)) : "—");
export const dateTime = (d: Date | string | null | undefined) => (d ? dateTimeFmt.format(new Date(d)) : "—");
export const month = (d: Date | string) => monthFmt.format(new Date(d));
