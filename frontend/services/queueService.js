import httpClient from './httpClient';

export const getAllQueues = async () => {
  return httpClient.get('/queues');
};

export const createQueue = async (queueData) => {
  return httpClient.post('/queues', queueData);
};

export const joinQueue = async (queueId) => {
  return httpClient.patch(`/queues/${queueId}/join`, {});
};

export const updateQueue = async (queueId, queueData) => {
  return httpClient.put(`/queues/${queueId}`, queueData);
};

export const deleteQueue = async (queueId) => {
  return httpClient.delete(`/queues/${queueId}`);
};
