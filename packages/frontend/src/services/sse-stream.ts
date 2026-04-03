export const streamSSE = (
  url: string,
  onMessage: (data: string) => void,
  onError: (error: Error) => void
) => {
  const eventSource = new EventSource(url);

  eventSource.onmessage = (event) => {
    try {
      const data = JSON.parse(event.data);
      onMessage(data.token || '');
    } catch {
      onMessage(event.data);
    }
  };

  eventSource.onerror = () => {
    eventSource.close();
    onError(new Error('SSE connection error'));
  };

  return eventSource;
};

export const closeSSE = (eventSource: EventSource) => {
  eventSource.close();
};
