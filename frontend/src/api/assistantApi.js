import { api } from './client'

export const assistantApi = {
  statut: () => api.get('/assistant/status'),
  discuter: ({ messages, contexte, model }) =>
    api.post('/assistant/chat', { messages, contexte, model }),
}
