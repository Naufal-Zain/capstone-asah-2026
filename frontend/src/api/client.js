const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api';

class ApiClient {
  constructor() {
    // Permintaan GET identik yang masih berjalan (mis. efek React StrictMode)
    // berbagi satu promise agar tidak menghabiskan kuota rate limit.
    // Hanya GET: mutasi tetap dikirim ulang supaya data tidak pernah basi.
    this.inFlight = new Map();
  }

  getToken() {
    return localStorage.getItem('pos_token');
  }

  setToken(token) {
    if (token) {
      localStorage.setItem('pos_token', token);
    } else {
      localStorage.removeItem('pos_token');
    }
  }

  async request(endpoint, options = {}) {
    const token = this.getToken();
    const headers = {
      Accept: 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    };

    // Don't set Content-Type if body is FormData
    if (options.body && !(options.body instanceof FormData) && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }

    const url = endpoint.startsWith('http') ? endpoint : `${BASE_URL}${endpoint.startsWith('/') ? '' : '/'}${endpoint}`;

    // FormData tidak punya representasi stabil, jadi lewati deduplikasi.
    if (options.body instanceof FormData) {
      return this._send(url, options, headers);
    }

    // Hanya baca (GET/HEAD) yang boleh digabung.
    const method = (options.method || 'GET').toUpperCase();
    if (method !== 'GET' && method !== 'HEAD') {
      return this._send(url, options, headers);
    }

    const key = `${method} ${url}`;
    if (this.inFlight.has(key)) {
      return this.inFlight.get(key);
    }

    const promise = this._send(url, options, headers).finally(() => {
      this.inFlight.delete(key);
    });

    this.inFlight.set(key, promise);
    return promise;
  }

  async _send(url, options, headers) {
    const response = await fetch(url, {
      ...options,
      headers,
    });

    if (response.status === 401) {
      this.setToken(null);
      window.dispatchEvent(new CustomEvent('auth:unauthorized'));
    }

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      // Laravel mengirim "Too Many Attempts." mentah untuk 429. Terjemahkan
      // sekali di sini agar semua komponen menampilkan pesan yang ramah.
      const error = new Error(
        response.status === 429
          ? 'Terlalu banyak permintaan. Coba lagi sebentar.'
          : errorData.message || errorData.response || `Request failed with status ${response.status}`
      );
      error.status = response.status;
      error.errors = errorData.errors;
      throw error;
    }

    return await response.json();
  }

  get(endpoint, params = {}) {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, val]) => {
      if (val !== undefined && val !== null && val !== '') {
        query.append(key, val);
      }
    });
    const queryString = query.toString();
    return this.request(queryString ? `${endpoint}?${queryString}` : endpoint, {
      method: 'GET',
    });
  }

  post(endpoint, data = {}, isFormData = false) {
    return this.request(endpoint, {
      method: 'POST',
      body: isFormData ? data : JSON.stringify(data),
    });
  }

  put(endpoint, data = {}) {
    return this.request(endpoint, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  patch(endpoint, data = {}) {
    return this.request(endpoint, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  delete(endpoint) {
    return this.request(endpoint, {
      method: 'DELETE',
    });
  }

  // Method to download binary file (e.g. Excel .xlsx)
  async downloadFile(endpoint, params = {}) {
    const token = this.getToken();
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, val]) => {
      if (val !== undefined && val !== null && val !== '') {
        query.append(key, val);
      }
    });
    const queryString = query.toString();
    const url = `${BASE_URL}${endpoint.startsWith('/') ? '' : '/'}${endpoint}${queryString ? `?${queryString}` : ''}`;

    const response = await fetch(url, {
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });

    if (!response.ok) {
      throw new Error(`Gagal mengunduh file (Status: ${response.status})`);
    }

    // Try getting filename from Content-Disposition header
    let filename = 'Laporan-Penjualan.xlsx';
    const disposition = response.headers.get('content-disposition');
    if (disposition && disposition.includes('filename=')) {
      const match = disposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/);
      if (match && match[1]) {
        filename = match[1].replace(/['"]/g, '');
      }
    }

    const blob = await response.blob();
    const downloadUrl = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = downloadUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(downloadUrl);
    return true;
  }
}

export const api = new ApiClient();
export default api;
