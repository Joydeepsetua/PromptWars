const months = "JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC".split(" ");

function orbitOffset(i: number) {
  // Round away tiny differences in Math.sin between Node and browsers.
  return Number((25 * Math.sin((i * Math.PI) / 12)).toFixed(3));
}

export function Orbit() {
  return (
    <svg aria-hidden="true" viewBox="-230 -230 460 460" className="orbit">
      <defs>
        <linearGradient id="ribbon" x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#9beaff" />
          <stop offset=".44" stopColor="#9480ff" />
          <stop offset="1" stopColor="#f0adfc" />
        </linearGradient>
      </defs>
      {months.map((m, i) => (
        <text
          key={m}
          transform={`rotate(${i * 30}) translate(0 -202)`}
          textAnchor="middle"
          fontSize="10"
          letterSpacing="2"
          fill="#c4c2dd"
        >
          {m}
        </text>
      ))}
      {Array.from({ length: 120 }, (_, i) => (
        <path
          key={i}
          transform={`rotate(${i * 3})`}
          stroke={i % 10 ? "#534f73" : "#c8bbff"}
          d={i % 10 ? "M0 -191v4" : "M0 -191v10"}
        />
      ))}
      {Array.from({ length: 72 }, (_, i) => (
        <ellipse
          key={i}
          rx="164"
          ry="68"
          transform={`rotate(${i * 2.5}) translate(${orbitOffset(i)} 0)`}
          stroke="url(#ribbon)"
          opacity=".64"
          fill="none"
        />
      ))}
      <path
        fill="#edebff"
        d="M0 -26Q2 -2 26 0Q2 2 0 26Q-2 2 -26 0Q-2 -2 0 -26"
      />
    </svg>
  );
}
