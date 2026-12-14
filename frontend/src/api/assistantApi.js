import { api } from './client'

export const assistantApi = {
  statut: () => api.get('/assistant/status'),
  discuter: ({ messages }) => api.post('/assistant/chat', { messages }),
}
