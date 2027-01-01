const icons = {
  close: 'M2 2h2v1h1v1h1v1h1v1h2V5h1V4h1V3h1V2h2v2h-1v1h-1v1h-1v1h-1v2h1v1h1v1h1v1h1v2h-2v-1h-1v-1h-1v-1H9v-1H7v1H6v1H5v1H4v1H2v-2h1v-1h1v-1h1V9h1V7H5V6H4V5H3V4H2z',
  share: 'M7 0h2v1h1v1h1v1h1v2h-2V4H9v6H7V4H6v1H4V3h1V2h1V1h1zM1 6h4v2H3v6h10V8h-2V6h4v10H1z',
  home: 'M7 1h2v1h1v1h1v1h1v1h1v1h1v1h1v2h-2v6H9v-5H7v5H3V9H1V7h1V6h1V5h1V4h1V3h1V2h1z',
  domains: 'M1 2h5v1h1v1h2V3h1V2h5v11h-5v1H9v1H7v-1H6v-1H1zM3 4v7h3v1h1V5H6V4zM13 4h-3v1H9v7h1v-1h3z',
  records: 'M1 8h3v6H1zM6 4h3v10H6zM11 1h3v13h-3z',
  info: 'M4 0h8v1h2v1h1v2h1v8h-1v2h-1v1h-2v1H4v-1H2v-1H1v-2H0V4h1V2h1V1h2zM4 2v1H3v1H2v8h1v1h1v1h8v-1h1v-1h1V4h-1V3h-1V2zM7 4h2v2H7zM6 7h3v4h1v1H6v-1h1V8H6z',
  play: 'M3 1h2v1h2v1h1v1h2v1h1v1h2v1h1v2h-1v1h-2v1h-1v1H8v1H7v1H5v1H3z',
}

export function PixelIcon({ name }: { name: keyof typeof icons }) {
  return (
    <svg viewBox="0 0 16 16" width="22" height="22" fill="currentColor" fillRule="evenodd"
      shapeRendering="crispEdges" aria-hidden="true">
      <path d={icons[name]} />
    </svg>
  )
}
