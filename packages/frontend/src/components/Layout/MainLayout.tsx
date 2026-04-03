import { PanelGroup, Panel, PanelResizeHandle } from 'react-resizable-panels';
import { DocumentViewer } from '../DocumentViewer/DocumentViewer';
import { ChatWindow } from '../ChatWindow/ChatWindow';
import { Scratchpad } from '../Scratchpad/Scratchpad';

export const MainLayout = () => {
  return (
    <PanelGroup direction="horizontal" className="w-full h-screen">
      <Panel defaultSize={25} minSize={15} maxSize={50}>
        <DocumentViewer />
      </Panel>

      <PanelResizeHandle className="w-1 bg-gray-300 hover:bg-blue-500 transition-colors cursor-col-resize" />

      <PanelGroup direction="vertical">
        <Panel defaultSize={60} minSize={30} maxSize={80}>
          <ChatWindow />
        </Panel>

        <PanelResizeHandle className="h-1 bg-gray-300 hover:bg-blue-500 transition-colors cursor-row-resize" />

        <Panel defaultSize={40} minSize={20} maxSize={70}>
          <Scratchpad />
        </Panel>
      </PanelGroup>
    </PanelGroup>
  );
};
