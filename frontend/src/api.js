import axios from 'axios';

const API = axios.create({ baseURL: 'http://localhost:8000' });

// Attach JWT token to every request
API.interceptors.request.use(config => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Auto logout if token expires
API.interceptors.response.use(
  res => res,
  err => {
    if (err.response?.status === 401) {
      localStorage.clear();
      window.location.href = '/';
    }
    return Promise.reject(err);
  }
);

export const auth = {
  login:    (data) => API.post('/auth/login', data),
  register: (data) => API.post('/auth/register', data),
};

export const complaints = {
  submit:   (data) => API.post('/complaints/', data),
  getAll:   ()     => API.get('/complaints/'),
  getMine:  ()     => API.get('/my-complaints/'),
  update:   (id, data) => API.patch(`/complaints/${id}`, data),
  heatmap:  ()     => API.get('/complaints/map/heatmap'),
};

export const dashboard = {
  stats: () => API.get('/dashboard/stats'),
};

export default API;