import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';

import {
  BaseCopilotComponent,
  createCopilotTextContent,
  type ISPHostAcknowledgedResult
} from '@microsoft/sp-copilot-component';
import type { MSGraphClientV3 } from '@microsoft/sp-http';

import ModernSearch from './components/ModernSearch';
import type { IHostActions, IModernSearchProps } from './components/IModernSearchProps';
import type { IModernSearchCopilotComponentProperties } from './ModernSearchCopilotComponentProperties';
import { normalizeProps } from './services/kqlBuilder';
import { SearchService, type GraphPost } from './services/SearchService';

import * as strings from 'ModernSearchCopilotComponentStrings';

/**
 * Copilot Modern Search: SharePoint/OneDrive document search with refiners,
 * rendered inside Microsoft 365 Copilot.
 *
 * - The agent sends structured props (query, fileTypes, site, dateRange, sortBy).
 * - The component builds the KQL and calls Graph /search/query with the
 *   signed-in user's identity (brokered SSO through MSGraphClientV3), so
 *   results are security trimmed.
 * - Inline: top 5. Full screen: refiners, sorting and paging.
 */
export default class ModernSearchCopilotComponent extends BaseCopilotComponent<IModernSearchCopilotComponentProperties> {
  private _root: Root | undefined;
  private _searchService: SearchService | undefined;
  private _host: IHostActions | undefined;
  private _graphClient: Promise<MSGraphClientV3> | undefined;
  private _lastHeight: number = 0;
  private _lastMode: string | undefined;

  /**
   * The framework's auto-resize can keep the first (loading) height, which cut
   * the inline results off below the fold. Ask the host for the content's
   * real height whenever it changes, in inline mode only.
   */
  private _onContentHeightChange = (height: number): void => {
    if ((this.hostContext.displayMode ?? 'inline') !== 'inline' || height <= 0 || Math.abs(height - this._lastHeight) < 2) {
      return;
    }
    this._lastHeight = height;
    const maxHeight: number | undefined = this.hostContext.containerDimensions?.maxHeight;
    const width: number =
      Math.ceil(this.context.domElement.getBoundingClientRect().width) || this.hostContext.containerDimensions?.width || 0;
    this.requestSizeChangeAsync(width, maxHeight ? Math.min(height, maxHeight) : height).catch(() => undefined);
  };

  /** Created lazily and reused; a failed creation is retried on the next call. */
  private _getGraphClient(): Promise<MSGraphClientV3> {
    if (!this._graphClient) {
      const pending: Promise<MSGraphClientV3> = this.context.msGraphClientFactory.getClient('3');
      this._graphClient = pending;
      pending.catch(() => {
        if (this._graphClient === pending) {
          this._graphClient = undefined;
        }
      });
    }
    return this._graphClient;
  }

  protected async onInit(): Promise<void> {
    const post: GraphPost = async (path, body, headers) => {
      const client: MSGraphClientV3 = await this._getGraphClient();
      let request = client.api(path).version('v1.0');
      for (const name of Object.keys(headers ?? {})) {
        request = request.header(name, (headers as Record<string, string>)[name]);
      }
      return request.post(body);
    };
    this._searchService = new SearchService(post);

    const bridge = this.context.copilotBridge;
    const win: Window | null = this.context.domElement.ownerDocument.defaultView;
    this._host = {
      requestFullScreen: async () => {
        // The host decides; state follows hostContext.displayMode on the next render.
        await this.requestDisplayModeAsync('fullscreen');
      },
      openLink: async (url: string) => {
        let result: ISPHostAcknowledgedResult | undefined;
        try {
          result = await bridge.openLinkAsync(url);
        } catch {
          result = { isError: true };
        }
        if (result?.isError) {
          win?.open(url, '_blank', 'noopener,noreferrer');
        }
      },
      sendFollowUp: async (text: string) => {
        const result: ISPHostAcknowledgedResult = await bridge.sendFollowUpMessageAsync([createCopilotTextContent(text)]);
        return !result?.isError;
      },
      updateModelContext: async (text: string) => {
        await bridge.updateModelContextAsync({ content: [createCopilotTextContent(text)] });
      }
    };
  }

  protected render(): void {
    if (!this._searchService || !this._host) {
      return;
    }
    const hostContext = this.hostContext;
    if (hostContext.displayMode !== this._lastMode) {
      // New display mode: the host may have reset the frame size, so report again.
      this._lastMode = hostContext.displayMode;
      this._lastHeight = 0;
    }
    const props: IModernSearchProps = {
      searchProps: normalizeProps(this.properties),
      searchService: this._searchService,
      displayMode: hostContext.displayMode ?? 'inline',
      canGoFullScreen: (hostContext.availableDisplayModes ?? ['inline', 'fullscreen']).indexOf('fullscreen') !== -1,
      theme: hostContext.theme,
      host: this._host,
      targetDocument: this.context.domElement.ownerDocument,
      strings,
      locale: this.context.pageContext?.cultureInfo?.currentUICultureName || 'en-US',
      onContentHeightChange: this._onContentHeightChange
    };

    if (!this._root) {
      this._root = createRoot(this.context.domElement);
    }
    this._root.render(React.createElement(ModernSearch, props));
  }

  protected async onTeardown(): Promise<void> {
    this._root?.unmount();
    this._root = undefined;
  }
}
