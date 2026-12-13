import type { SPCopilotDisplayMode, SPCopilotTheme } from '@microsoft/sp-copilot-component';

import type { INormalizedSearchProps } from '../models/ISearchProps';
import type { SearchService } from '../services/SearchService';

export type IStrings = IModernSearchCopilotComponentStrings;

/** Host operations, wired to the Copilot bridge by the component class. */
export interface IHostActions {
  /** Asks the host to switch to full screen. The host decides. */
  requestFullScreen(): Promise<void>;
  /** Opens a URL through the host (falls back to window.open). */
  openLink(url: string): Promise<void>;
  /** Sends a message to the conversation on the user's behalf. Resolves false when the host refuses. */
  sendFollowUp(text: string): Promise<boolean>;
  /** Tells Copilot what is on screen, so the user can say "summarize the second one". */
  updateModelContext(text: string): Promise<void>;
}

export interface IModernSearchProps {
  /** Validated tool arguments from the agent. */
  searchProps: INormalizedSearchProps;
  searchService: SearchService;
  displayMode: SPCopilotDisplayMode;
  /** True when the host advertises full screen. */
  canGoFullScreen: boolean;
  theme: SPCopilotTheme | undefined;
  host: IHostActions;
  /** The iframe document, where Fluent styles must be injected. */
  targetDocument: Document | undefined;
  strings: IStrings;
  /** UI culture, e.g. "en-US", for date formatting. */
  locale: string;
  /**
   * Called with the rendered content height whenever it changes, so the
   * component can ask the host for a matching inline frame height.
   */
  onContentHeightChange?: (height: number) => void;
}
