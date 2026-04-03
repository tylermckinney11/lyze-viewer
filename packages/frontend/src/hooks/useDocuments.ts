import { useQuery } from '@tanstack/react-query';
import apiClient from '../services/api-client';
import { Document } from '@lyze-viewer/shared';

export const useDocuments = () => {
  return useQuery({
    queryKey: ['documents'],
    queryFn: async () => {
      const response = await apiClient.get<{ documents: Document[] }>(
        '/api/documents'
      );
      return response.data.documents;
    },
  });
};
