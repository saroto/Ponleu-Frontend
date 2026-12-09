import axios from "axios";

export const api = axios.create({
    baseURL: "/api",
    timeout: 15000,
    withCredentials: true,
    headers: {
        Accept: "application/json",
    },
});

api.interceptors.request.use(
    (config) => {
        return config;
    },
    (error) => Promise.reject(error)
);

api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401) {
            // Handle unauthorized requests
        }

        return Promise.reject(error);
    }
);