import { useState, useEffect, useCallback, useRef } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import AppLayout from './components/layout/AppLayout';
import OverviewPage from './pages/OverviewPage';
import PracticePage from './pages/PracticePage';
import AnalyticsPage from './pages/AnalyticsPage';
import RevisionsPage from './pages/RevisionsPage';
import HistoryPage from './pages/HistoryPage';
import apiService from './services/api';
import './index.css';

function App() {
  const [problems, setProblems] = useState([]);
  const [summary, setSummary] = useState(null);
  const [consistency, setConsistency] = useState(null);
  const [mistakeStats, setMistakeStats] = useState(null);
  const [plan, setPlan] = useState(null);
  const [upcomingRevisions, setUpcomingRevisions] = useState([]);
  const [revisionHistory, setRevisionHistory] = useState([]);
  const [topicPerformance, setTopicPerformance] = useState(null);
  const [historyGroups, setHistoryGroups] = useState(null);
  const [loading, setLoading] = useState(true);
  const [retrying, setRetrying] = useState(false);
  const [error, setError] = useState(null);
  const [formKey, setFormKey] = useState(0);
  const requestSeqRef = useRef(0);

  const applyDashboardData = useCallback((data) => {
    setProblems(data.problems);
    setSummary(data.summary);
    setConsistency(data.consistency);
    setMistakeStats(data.mistakeStats);
    setPlan(data.plan);
    setUpcomingRevisions(data.upcomingRevisions?.upcoming_revisions || []);
    setRevisionHistory(data.revisionHistory?.revision_history || []);
    setTopicPerformance(data.topicPerformance);
    setHistoryGroups(data.historyGroups);
    if (data.errors.length > 0) {
      setError({
        message: data.errors[0].message,
        allFailed: data.allFailed
      });
    } else {
      setError(null);
    }
  }, []);

  const fetchData = useCallback(async () => {
    const seq = ++requestSeqRef.current;
    try {
      const data = await apiService.getAllDashboardData();
      if (seq !== requestSeqRef.current) return;
      applyDashboardData(data);
    } catch (err) {
      if (seq !== requestSeqRef.current) return;
      console.error('Error fetching dashboard data:', err);
      setError({
        message: err?.message || 'Failed to load dashboard data.',
        allFailed: true
      });
    } finally {
      if (seq === requestSeqRef.current) {
        setLoading(false);
        setRetrying(false);
      }
    }
  }, [applyDashboardData]);

  useEffect(() => {
    let active = true;
    const seq = ++requestSeqRef.current;
    (async () => {
      try {
        const data = await apiService.getAllDashboardData();
        if (active && seq === requestSeqRef.current) {
          applyDashboardData(data);
        }
      } catch (err) {
        console.error('Error fetching dashboard data:', err);
        if (active && seq === requestSeqRef.current) {
          setError({
            message: err?.message || 'Failed to load dashboard data.',
            allFailed: true
          });
        }
      } finally {
        if (active && seq === requestSeqRef.current) {
          setLoading(false);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [applyDashboardData]);

  const handleRetry = async () => {
    setRetrying(true);
    await fetchData();
  };

  const handleProblemAdded = async (formData) => {
    await apiService.addProblem(formData);
    await fetchData();
    setFormKey((prev) => prev + 1);
  };

  const handleCompleteRevision = async (revisionId, outcome = 'success') => {
    await apiService.completeRevision(revisionId, outcome);
    await fetchData();
  };

  const handleDeleteProblem = async (problemId) => {
    await apiService.deleteProblem(problemId);
    await fetchData();
  };

  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppLayout />}>
          <Route
            path="/"
            element={
              <OverviewPage
                plan={plan}
                loading={loading}
                error={error}
                retrying={retrying}
                onRetry={handleRetry}
                problems={problems}
                summary={summary}
                consistency={consistency}
                mistakeStats={mistakeStats}
                topicPerformance={topicPerformance}
                historyGroups={historyGroups}
                handleProblemAdded={handleProblemAdded}
                handleCompleteRevision={handleCompleteRevision}
                formKey={formKey}
              />
            }
          />
          <Route
            path="/practice"
            element={
              <PracticePage
                onProblemAdded={handleProblemAdded}
                problems={problems}
                loading={loading}
                error={error}
                retrying={retrying}
                onRetry={handleRetry}
              />
            }
          />
          <Route
            path="/analytics"
            element={
              <AnalyticsPage
                summary={summary}
                consistency={consistency}
                mistakeStats={mistakeStats}
                topicPerformance={topicPerformance}
                loading={loading}
                error={error}
                retrying={retrying}
                onRetry={handleRetry}
              />
            }
          />
          <Route
            path="/revisions"
            element={
              <RevisionsPage
                plan={plan}
                upcomingRevisions={upcomingRevisions}
                revisionHistory={revisionHistory}
                onCompleteRevision={handleCompleteRevision}
                loading={loading}
                error={error}
                retrying={retrying}
                onRetry={handleRetry}
              />
            }
          />
          <Route
            path="/history"
            element={
              <HistoryPage
                historyGroups={historyGroups}
                problems={problems}
                onDeleteProblem={handleDeleteProblem}
                loading={loading}
                error={error}
                retrying={retrying}
                onRetry={handleRetry}
              />
            }
          />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
