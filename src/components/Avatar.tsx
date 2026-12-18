/** Person icons for dialogues and profiles. gender: "male" | "female" | anything else = neutral. */
export default function Avatar({ gender, size = 40, className = "" }: { gender?: string; size?: number; className?: string }) {
  const female = gender === "female", male = gender === "male";
  const bg = female ? "#F9A8D4" : male ? "#6BB8FF" : "#A5B4CF";
  return (<svg width={size} height={size} viewBox="0 0 40 40" className={className} role="img" aria-label={female ? "Female speaker" : male ? "Male speaker" : "Speaker"}>
    <circle cx="20" cy="20" r="20" fill={bg} />
    {female && <path d="M10 22c0-9 4-13 10-13s10 4 10 13c0 4-1 7-2 9v-9c-4 0-7-2-8-5-1 3-4 5-8 5v9c-1-2-2-5-2-9z" fill="#7A2E5A" />}
    {male && <path d="M12 17c0-6 3-9 8-9s8 3 8 9c-3-1-5-3-6-5-2 3-6 5-10 5z" fill="#1E3A5F" />}
    <circle cx="20" cy="17" r="6" fill="#FFE2C6" /><path d="M8 38c1-7 6-10 12-10s11 3 12 10" fill="#fff" fillOpacity=".92" />
  </svg>);
}
const MALE = /[伟明刚强军杰磊勇涛斌浩峰龙飞鹏宇辉健超凯哲]|大卫|大衛|爸爸|先生|叔叔|爷爷|哥|弟|男|David|Tom|Jack|John|Mike|Peter|Li Ming/i;
const FEMALE = /[丽芳娜红梅玲燕莉婷雪敏琳娟艳萍倩雯颖琪]|玛丽|瑪麗|安娜|妈妈|女士|小姐|阿姨|奶奶|姐|妹|女|Mary|Anna|Amy|Lily|Linda|Lisa|Sara/i;
/** Guess from the speaker's name. Unknown names (A, B, 老师) get the neutral icon. */
export function guessGender(name?: string | null): "male" | "female" | "neutral" {
  if (!name) return "neutral"; if (FEMALE.test(name)) return "female"; if (MALE.test(name)) return "male"; return "neutral";
}
