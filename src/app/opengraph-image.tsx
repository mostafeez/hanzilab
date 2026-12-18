import { ImageResponse } from "next/og";
export const alt = "HanziLab - Learn Chinese Smarter";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export default function Image() {
  return new ImageResponse(
    (<div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 80, background: "linear-gradient(135deg,#EAF4FF,#FFFFFF 60%,#CFE6FF)", color: "#172B45", fontFamily: "sans-serif" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 24 }}><div style={{ width: 110, height: 110, borderRadius: 28, background: "linear-gradient(135deg,#6BB8FF,#438FE8)", color: "#fff", fontSize: 72, display: "flex", alignItems: "center", justifyContent: "center" }}>H</div><div style={{ fontSize: 76, fontWeight: 800 }}>HanziLab</div></div>
      <div style={{ marginTop: 40, fontSize: 56, fontWeight: 700 }}>Learn Chinese Smarter</div>
      <div style={{ marginTop: 16, fontSize: 32, color: "#4A6178" }}>HSK 3.0 lessons, vocabulary, dialogues and mock exams</div></div>), size);
}
