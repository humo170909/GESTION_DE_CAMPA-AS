import QRCode from "qrcode";

/** Renderiza un QR como SVG en el servidor. El valor es un token opaco: el QR NO autoriza nada por sí mismo. */
export async function QrCode({ value, size = 180 }: { value: string; size?: number }) {
  const svg = await QRCode.toString(value, {
    type: "svg",
    margin: 1,
    width: size,
    color: { dark: "#0b1b33", light: "#ffffff" },
  });
  return (
    <div
      className="inline-block rounded-xl bg-white p-2"
      role="img"
      aria-label="Código QR de la tarjeta"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
