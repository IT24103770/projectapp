import httpClient from './httpClient';

export const getFeedbacks = async (queueId) => {
  const params = queueId ? { queue: queueId } : {};
  const res = await httpClient.get('/feedback', { params });
  return res.data;
};

export const getFeedbackById = async (id) => {
  const res = await httpClient.get(`/feedback/${id}`);
  return res.data;
};

export const createFeedback = async (data) => {
  const res = await httpClient.post('/feedback', data);
  return res.data;
};

export const updateFeedback = async (id, data) => {
  const res = await httpClient.put(`/feedback/${id}`, data);
  return res.data;
};

export const deleteFeedback = async (id) => {
  const res = await httpClient.delete(`/feedback/${id}`);
  return res.data;
};

export const getFeedbackInsights = async () => {
  const res = await httpClient.get('/feedback/insights');
  return res.data;
};
