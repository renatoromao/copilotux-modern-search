import * as React from 'react';
import { makeStyles, mergeClasses, tokens } from '@fluentui/react-components';
import {
  Code16Regular,
  Code20Regular,
  Document16Regular,
  Document20Regular,
  DocumentOnePage16Regular,
  DocumentOnePage20Regular,
  DocumentPdf16Regular,
  DocumentPdf20Regular,
  DocumentTable16Regular,
  DocumentTable20Regular,
  DocumentText16Regular,
  DocumentText20Regular,
  FolderZip16Regular,
  FolderZip20Regular,
  Image16Regular,
  Image20Regular,
  SlideText16Regular,
  SlideText20Regular,
  Video16Regular,
  Video20Regular,
  type FluentIcon
} from '@fluentui/react-icons';

type IconKind = 'pdf' | 'word' | 'excel' | 'powerpoint' | 'page' | 'text' | 'image' | 'video' | 'archive' | 'code' | 'other';

const KIND_BY_EXTENSION: Record<string, IconKind> = {
  pdf: 'pdf',
  doc: 'word', docx: 'word', docm: 'word', dotx: 'word', rtf: 'word',
  xls: 'excel', xlsx: 'excel', xlsm: 'excel', xlsb: 'excel', csv: 'excel',
  ppt: 'powerpoint', pptx: 'powerpoint', pptm: 'powerpoint', potx: 'powerpoint',
  aspx: 'page',
  txt: 'text', md: 'text', one: 'text',
  png: 'image', jpg: 'image', jpeg: 'image', gif: 'image', svg: 'image', webp: 'image',
  mp4: 'video', mov: 'video', avi: 'video', wmv: 'video',
  zip: 'archive', '7z': 'archive', rar: 'archive',
  json: 'code', xml: 'code', html: 'code', js: 'code', ts: 'code', ps1: 'code'
};

const ICONS: Record<IconKind, [FluentIcon, FluentIcon]> = {
  pdf: [DocumentPdf16Regular, DocumentPdf20Regular],
  word: [DocumentText16Regular, DocumentText20Regular],
  excel: [DocumentTable16Regular, DocumentTable20Regular],
  powerpoint: [SlideText16Regular, SlideText20Regular],
  page: [DocumentOnePage16Regular, DocumentOnePage20Regular],
  text: [DocumentText16Regular, DocumentText20Regular],
  image: [Image16Regular, Image20Regular],
  video: [Video16Regular, Video20Regular],
  archive: [FolderZip16Regular, FolderZip20Regular],
  code: [Code16Regular, Code20Regular],
  other: [Document16Regular, Document20Regular]
};

const useStyles = makeStyles({
  // Neutral tile, colored glyph: the type reads at a glance without a wall of pastel squares.
  tile: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    boxSizing: 'border-box',
    borderRadius: tokens.borderRadiusMedium,
    backgroundColor: tokens.colorNeutralBackground1,
    border: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}`
  },
  medium: { width: '36px', height: '36px', fontSize: '20px' },
  large: { width: '40px', height: '40px', fontSize: '22px', borderRadius: tokens.borderRadiusLarge },
  bare: { fontSize: '16px', flexShrink: 0 },
  pdf: { color: tokens.colorPaletteRedForeground1 },
  word: { color: tokens.colorPaletteBlueForeground2 },
  excel: { color: tokens.colorPaletteGreenForeground1 },
  powerpoint: { color: tokens.colorPaletteDarkOrangeForeground1 },
  image: { color: tokens.colorPalettePurpleForeground2 },
  video: { color: tokens.colorPaletteBerryForeground2 },
  archive: { color: tokens.colorPaletteMarigoldForeground2 },
  code: { color: tokens.colorPaletteTealForeground2 },
  page: { color: tokens.colorPaletteCornflowerForeground2 },
  neutral: { color: tokens.colorNeutralForeground3 }
});

export function fileKind(fileType: string): IconKind {
  return KIND_BY_EXTENSION[fileType] ?? 'other';
}

export interface IFileTypeIconProps {
  fileType: string;
  /** tile = outlined square (result rows); bare = small colored glyph (refiner chips). */
  variant?: 'tile' | 'bare';
  size?: 'medium' | 'large';
}

export function FileTypeIcon(props: IFileTypeIconProps): React.ReactElement {
  const styles = useStyles();
  const kind: IconKind = fileKind(props.fileType);
  const [Small, Regular] = ICONS[kind];
  const color: string = kind === 'other' || kind === 'text' ? styles.neutral : styles[kind];

  if (props.variant === 'bare') {
    return <Small className={mergeClasses(styles.bare, color)} aria-hidden="true" />;
  }
  return (
    <span className={mergeClasses(styles.tile, props.size === 'large' ? styles.large : styles.medium, color)} aria-hidden="true">
      <Regular />
    </span>
  );
}
