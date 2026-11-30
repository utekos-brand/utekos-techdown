// Schematic side section for hand movements that have no corresponding 3D clip.
const folds = {
  '27861': ['Løft bretten videre opp', 'M135 45 L135 182 Q135 199 145 199 Q156 199 156 182 L156 75', 170,142,170,79],
  '29335': ['Løft den ytre kanten', 'M135 45 L135 168 Q135 183 144 183 Q156 183 156 168 L156 91', 120,188,120,146],
  '29486': ['Før stoffet ned igjen', 'M135 45 L135 205 Q135 220 145 220 Q155 220 155 205 L155 154', 173,156,173,213],
  '66480': ['Løft ryggstoffet', 'M138 42 L138 108 Q163 104 161 119 Q160 130 142 124 L140 218', 118,174,118,108],
  '67618': ['Trekk i sidesnoren', 'M128 42 Q125 90 148 123 Q132 160 130 218', 158,123,211,123],
  '67251': ['Stoffet samles ved livet', 'M128 42 Q125 90 148 123 Q132 160 130 218', 209, 100,156,123],
  '67697': ['Gi snoren slakk', 'M132 42 Q132 91 135 123 Q133 171 132 218', 118,141,118,196],
};
export function modeDiagram(key) {
  const [label,path,x1,y1,x2,y2] = folds[key];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 260">
   <defs><marker id="a" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path fill="#ffb595" d="M0 0L10 5L0 10Z"/></marker></defs>
   <rect width="300" height="260" fill="#082421"/><text x="150" y="26" text-anchor="middle" fill="#f0eee9" font-family="sans-serif" font-size="16">${label}</text>
   <path d="M136 42V218" fill="none" stroke="#839a92" stroke-dasharray="3 5"/>
   <path d="${path}" fill="none" stroke="#cbe8e4" stroke-width="6" stroke-linecap="round"/>
   <path d="M${x1} ${y1}L${x2} ${y2}" stroke="#ffb595" stroke-width="3" marker-end="url(#a)"/>
   <text x="150" y="247" text-anchor="middle" fill="#dce8e5" font-family="sans-serif" font-size="13">Stoffet sett fra siden</text></svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}
