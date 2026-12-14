import { tokens, type GriffelStyle } from '@fluentui/react-components';

/*
 * Style fragments shared by the result rows, so documents, messages and sites
 * look like one list. Spread them into a component's makeStyles.
 */

/** Rows separated by hairlines on one surface, instead of a stack of bordered cards. */
export const dividedList: GriffelStyle = {
  display: 'flex',
  flexDirection: 'column',
  containerType: 'inline-size',
  '& > * + *': { borderTop: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke3}` }
};

export const rowCompact: GriffelStyle = {
  padding: `${tokens.spacingVerticalS} ${tokens.spacingHorizontalS}`,
  borderRadius: tokens.borderRadiusMedium,
  ':hover': { backgroundColor: tokens.colorSubtleBackgroundHover }
};

export const rowFull: GriffelStyle = {
  padding: `${tokens.spacingVerticalL} ${tokens.spacingHorizontalS}`,
  ':hover': { backgroundColor: tokens.colorSubtleBackgroundHover }
};

/** Row title that also stretches its click target over the whole row. */
export const rowTitle: GriffelStyle = {
  color: tokens.colorNeutralForeground1,
  fontSize: tokens.fontSizeBase300,
  lineHeight: tokens.lineHeightBase300,
  fontWeight: tokens.fontWeightSemibold,
  textDecorationLine: 'none',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  outlineStyle: 'none',
  ':hover': { textDecorationLine: 'underline', textUnderlineOffset: '2px' },
  '::after': { content: '""', position: 'absolute', inset: 0, borderRadius: tokens.borderRadiusMedium },
  ':focus-visible::after': { outline: `${tokens.strokeWidthThick} solid ${tokens.colorStrokeFocus2}`, outlineOffset: '-2px' }
};

export const rowTitleFull: GriffelStyle = {
  fontSize: tokens.fontSizeBase400,
  lineHeight: tokens.lineHeightBase400,
  whiteSpace: 'normal',
  textWrap: 'pretty',
  display: '-webkit-box',
  WebkitLineClamp: 2,
  WebkitBoxOrient: 'vertical'
} as GriffelStyle;

export const rowMeta: GriffelStyle = {
  color: tokens.colorNeutralForeground3,
  fontSize: tokens.fontSizeBase200,
  lineHeight: tokens.lineHeightBase200,
  fontVariantNumeric: 'tabular-nums',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap'
};

export const rowSummary: GriffelStyle = {
  color: tokens.colorNeutralForeground2,
  fontSize: tokens.fontSizeBase200,
  lineHeight: tokens.lineHeightBase300,
  textWrap: 'pretty',
  display: '-webkit-box',
  WebkitLineClamp: 2,
  WebkitBoxOrient: 'vertical',
  overflow: 'hidden'
} as GriffelStyle;

/** Hover toolbar over the row's right edge; it takes no width from the text. */
export const rowActions: GriffelStyle = {
  position: 'absolute',
  zIndex: 1,
  right: tokens.spacingHorizontalS,
  display: 'flex',
  gap: '2px',
  padding: '2px',
  borderRadius: tokens.borderRadiusMedium,
  backgroundColor: tokens.colorNeutralBackground1,
  border: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}`,
  boxShadow: tokens.shadow2,
  opacity: 0,
  transitionProperty: 'opacity',
  transitionDuration: tokens.durationFaster,
  '@media (hover: none)': { opacity: 1 },
  '@media (prefers-reduced-motion: reduce)': { transitionDuration: '0s' }
};

/** A count next to a label: muted digits of equal width, no bubble. */
export const count: GriffelStyle = {
  color: tokens.colorNeutralForeground3,
  fontSize: tokens.fontSizeBase200,
  fontWeight: tokens.fontWeightRegular,
  fontVariantNumeric: 'tabular-nums'
};
