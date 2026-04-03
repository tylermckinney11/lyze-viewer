import { PanelGroup, Panel, PanelResizeHandle } from 'react-resizable-panels';
import { DocumentViewer } from '../DocumentViewer/DocumentViewer';
import { ChatWindow } from '../ChatWindow/ChatWindow';
import { Scratchpad } from '../Scratchpad/Scratchpad';

export const SimpleLayout = () => {
  return (
    <PanelGroup direction="horizontal" className="w-full h-screen">
      <Panel defaultSize={60} minSize={25} maxSize={85} className="overflow-hidden">
        <DocumentViewer />
      </Panel>

      <PanelResizeHandle className="w-2 bg-gray-300 dark:bg-gray-700 hover:bg-blue-500 dark:hover:bg-blue-400 transition-colors cursor-col-resize active:bg-blue-500 focus:outline-none pointer-events-auto" />

      <Panel className="w-full h-full overflow-hidden">
        <PanelGroup direction="vertical" className="w-full h-full">
          <Panel defaultSize={60} minSize={15} maxSize={80} className="overflow-hidden">
            <ChatWindow />
          </Panel>

          <PanelResizeHandle style={{ pointerEvents: 'auto' }} className="h-2 bg-gray-300 dark:bg-gray-700 hover:bg-blue-500 dark:hover:bg-blue-400 transition-colors cursor-row-resize active:bg-blue-500 focus:outline-none" />

          <Panel defaultSize={40} minSize={15} maxSize={70} className="overflow-hidden">
            <Scratchpad />
          </Panel>
        </PanelGroup>
      </Panel>
    </PanelGroup>
  );
};
