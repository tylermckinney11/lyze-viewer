import { useEffect, useState } from 'react';
import apiClient from '../services/api-client';
import { OllamaModel } from '@lyze-viewer/shared';
import { useSettingsStore } from '../stores/settingsStore';

export const useOllama = () => {
  const [models, setModels] = useState<OllamaModel[]>([]);
  const [isConnected, setIsConnected] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const setConnectedToOllama = useSettingsStore((s) => s.setConnectedToOllama);

  useEffect(() => {
    const checkConnection = async () => {
      setIsLoading(true);
      try {
        const response = await apiClient.get<{ models: OllamaModel[] }>(
          '/api/models'
        );
        setModels(response.data.models || []);
        setIsConnected(true);
        setConnectedToOllama(true);
      } catch {
        setIsConnected(false);
        setConnectedToOllama(false);
      } finally {
        setIsLoading(false);
      }
    };

    checkConnection();
  }, []);

  return { models, isConnected, isLoading };
};
