import { ImageResponse } from "next/og";
export const alt = "FRAME — Creative Intelligence Studio";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export default function Image() {
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        width: "100%",
        height: "100%",
        background: "#09090b",
        padding: 60,
        color: "#f5f5f5",
      }}
    >
      <div
        style={{
          display: "flex",
          width: "100%",
          flexDirection: "column",
          justifyContent: "center",
          border: "2px solid #e4d3ac",
          paddingLeft: 70,
        }}
      >
        <div
          style={{
            display: "flex",
            fontSize: 36,
            letterSpacing: 6,
            color: "#d3f88b",
          }}
        >
          CREATIVE INTELLIGENCE STUDIO
        </div>
        <div
          style={{
            display: "flex",
            fontSize: 190,
            fontWeight: 700,
            letterSpacing: 16,
          }}
        >
          FRAME
        </div>
        <div style={{ display: "flex", fontSize: 42, color: "#e4d3ac" }}>
          Your film or music concept. A complete release kit.
        </div>
      </div>
    </div>,
    size,
  );
}
