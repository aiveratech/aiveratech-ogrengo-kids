type Props = { word: string; size?: 'small' | 'large' };

const palette: Record<string, { bg: string; main: string; accent: string }> = {
  apple: { bg: '#FFF0F0', main: '#EF4444', accent: '#166534' },
  banana: { bg: '#FFF8D9', main: '#FACC15', accent: '#A16207' },
  orange: { bg: '#FFF1E6', main: '#FB923C', accent: '#166534' },
  cat: { bg: '#F3E8FF', main: '#A78BFA', accent: '#6D28D9' },
  dog: { bg: '#FFF1E6', main: '#C08457', accent: '#78350F' },
  bird: { bg: '#E0F2FE', main: '#38BDF8', accent: '#075985' },
  fish: { bg: '#E0F2FE', main: '#0EA5E9', accent: '#075985' },
  rabbit: { bg: '#FCE7F3', main: '#F9A8D4', accent: '#9D174D' },
  ball: { bg: '#EDE9FE', main: '#8B5CF6', accent: '#4C1D95' },
};
export function WordIllustration({ word, size = 'large' }: Props) {
  const colors = palette[word] || { bg: '#EAF2FD', main: '#60A5FA', accent: '#1D4ED8' };
  const dimension = size === 'large' ? 112 : 54;
  const common = { stroke: colors.accent, strokeWidth: 3, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <svg width={dimension} height={dimension} viewBox="0 0 100 100" role="img" aria-label={word} className="shrink-0">
      <circle cx="50" cy="50" r="47" fill={colors.bg} />
      {word === 'apple' ? <><path d="M51 30 C30 17 17 37 25 62 C31 84 46 84 51 76 C58 85 74 82 80 59 C87 35 69 19 51 30Z" fill={colors.main} {...common}/><path d="M51 30 Q48 18 55 10" fill="none" {...common}/><path d="M55 20 Q72 8 79 20 Q69 31 55 26Z" fill="#22C55E" {...common}/><path d="M34 43 Q30 53 34 61" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round"/></>
      : word === 'banana' ? <><path d="M18 26 Q31 73 76 76 Q87 74 87 62 Q53 61 34 19 Q25 12 18 26Z" fill={colors.main} {...common}/><path d="M18 25 L24 17 M76 76 L86 66" {...common}/></>
      : word === 'orange' ? <><circle cx="50" cy="53" r="29" fill={colors.main} {...common}/><path d="M49 23 Q48 13 57 12" fill="none" {...common}/><path d="M55 17 Q70 7 77 17 Q67 28 55 23Z" fill="#22C55E" {...common}/><circle cx="39" cy="42" r="3" fill="#fff" opacity=".7"/></>
      : word === 'cat' || word === 'rabbit' ? <><path d={word === 'cat' ? "M24 43 L20 17 L42 31 Q50 27 58 31 L80 17 L76 45" : "M30 42 Q18 2 39 18 L48 34 Q58 30 65 35 Q86 2 82 42"} fill={colors.main} {...common}/><circle cx="50" cy="57" r="29" fill={colors.main} {...common}/><circle cx="40" cy="54" r="3" fill="#172554"/><circle cx="60" cy="54" r="3" fill="#172554"/><path d="M46 65 Q50 69 54 65" fill="none" {...common}/><path d="M31 63 L15 60 M31 68 L16 72 M69 63 L85 60 M69 68 L84 72" fill="none" {...common}/></>
      : word === 'dog' ? <><path d="M28 39 Q8 20 16 53 Q20 69 34 61 M72 39 Q92 20 84 53 Q80 69 66 61" fill={colors.main} {...common}/><circle cx="50" cy="55" r="29" fill={colors.main} {...common}/><circle cx="40" cy="51" r="3" fill="#172554"/><circle cx="60" cy="51" r="3" fill="#172554"/><ellipse cx="50" cy="62" rx="7" ry="5" fill="#172554"/><path d="M50 67 Q45 76 39 70 M50 67 Q55 76 61 70" fill="none" {...common}/></>
      : word === 'bird' ? <><path d="M18 56 Q23 25 54 29 Q78 32 77 56 Q69 82 43 77 Q22 75 18 56Z" fill={colors.main} {...common}/><path d="M73 47 L91 55 L73 62Z" fill="#F59E0B" {...common}/><circle cx="63" cy="44" r="4" fill="#172554"/><path d="M35 51 Q48 41 59 58 Q48 68 35 51Z" fill="#fff" opacity=".75"/><path d="M45 78 L42 88 M58 78 L61 88" fill="none" {...common}/></>
      : word === 'fish' ? <><path d="M20 50 Q48 14 76 50 Q48 86 20 50Z" fill={colors.main} {...common}/><path d="M75 50 L91 32 L91 68Z" fill="#38BDF8" {...common}/><circle cx="38" cy="45" r="4" fill="#172554"/><path d="M49 49 Q58 58 67 49" fill="none" stroke="#fff" strokeWidth="3"/></>
      : word === 'ball' ? <><circle cx="50" cy="50" r="31" fill={colors.main} {...common}/><path d="M22 37 Q50 46 77 30 M22 64 Q52 54 78 70 M42 20 Q58 50 42 80 M61 20 Q44 50 61 80" fill="none" stroke="#fff" strokeWidth="4"/></>
      : <><rect x="23" y="23" width="54" height="54" rx="17" fill={colors.main} {...common}/><path d="M35 51 Q50 35 65 51 Q50 67 35 51Z" fill="#fff" opacity=".9"/><circle cx="50" cy="51" r="5" fill={colors.accent}/></>}
    </svg>
  );
}
