const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';
const DEFAULT_TIMEOUT_MS = 10000;

async function request(endpoint, options = {}) {
  const url = `${API_BASE_URL}${endpoint}`;
  const { signal: callerSignal, ...fetchOptions } = options;
  const controller = new AbortController();
  let timedOut = false;

  const onCallerAbort = () => {
    controller.abort(callerSignal?.reason);
  };

  if (callerSignal) {
    if (callerSignal.aborted) {
      controller.abort(callerSignal.reason);
    } else {
      callerSignal.addEventListener('abort', onCallerAbort, { once: true });
    }
  }

  const timeoutId = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, DEFAULT_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      ...fetchOptions,
      signal: controller.signal
    });
    if (!response.ok) {
      const errorText = await response.text().catch(() => '');
      throw new Error(`API Error [${response.status}] ${response.statusText}: ${errorText}`);
    }
    return await response.json();
  } catch (err) {
    if (timedOut) {
      throw new Error('Request timed out. Please check that the Prep OS server is running.', { cause: err });
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
    if (callerSignal) {
      callerSignal.removeEventListener('abort', onCallerAbort);
    }
  }
}

export const apiService = {
  getProblems: () => request('/problems'),
  getSummary: () => request('/stats/summary'),
  getConsistency: () => request('/stats/consistency'),
  getMistakes: () => request('/stats/mistakes'),
  getPlan: () => request('/plan'),
  getUpcomingRevisions: () => request('/revisions/upcoming'),
  getRevisionHistory: () => request('/revisions/history'),
  getTopicPerformance: () => request('/stats/topic-performance'),
  getHistoryGroups: () => request('/problems/history-groups'),

  addProblem: (formData) =>
    request('/problems', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(formData)
    }),

  deleteProblem: (problemId) =>
    request(`/problems/${problemId}`, {
      method: 'DELETE'
    }),

  completeRevision: (revisionId, outcome = 'success') =>
    request(`/revisions/${revisionId}/complete?outcome=${outcome}`, {
      method: 'POST'
    }),

  async getAllDashboardData() {
    const entries = [
      ['problems', this.getProblems()],
      ['summary', this.getSummary()],
      ['consistency', this.getConsistency()],
      ['mistakeStats', this.getMistakes()],
      ['plan', this.getPlan()],
      ['upcomingRevisions', this.getUpcomingRevisions()],
      ['revisionHistory', this.getRevisionHistory()],
      ['topicPerformance', this.getTopicPerformance()],
      ['historyGroups', this.getHistoryGroups()]
    ];

    const settled = await Promise.allSettled(entries.map(([, promise]) => promise));
    const errors = [];
    const result = {};

    settled.forEach((outcome, index) => {
      const key = entries[index][0];
      if (outcome.status === 'fulfilled') {
        result[key] = outcome.value;
      } else {
        result[key] = key === 'problems' ? [] : null;
        errors.push({
          key,
          message: outcome.reason?.message || 'Failed to connect to server'
        });
      }
    });

    return {
      ...result,
      errors,
      allFailed: errors.length === entries.length
    };
  }
};

export default apiService;
