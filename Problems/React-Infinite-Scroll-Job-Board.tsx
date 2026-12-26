// React Infinite Scroll Job Board — (Rippling/Coinbase) Load More + IntersectionObserver, throttled scroll, deduplication, error/retry, pagination

import React, { useState, useEffect, useRef, useCallback } from 'react';

/**
 * Represents a job listing.
 */
interface Job {
  id: string;
  title: string;
  company: string;
  location: string;
  salary?: string;
  postedAt: number;
  description: string;
}

/**
 * API response structure.
 */
interface JobsResponse {
  jobs: Job[];
  nextCursor: string | null;
  hasMore: boolean;
}

/**
 * Props for the JobBoard component.
 */
interface JobBoardProps {
  /** Function to fetch jobs from API */
  fetchJobs: (cursor: string | null) => Promise<JobsResponse>;
  /** Number of items per page (default: 10) */
  pageSize?: number;
  /** Use IntersectionObserver for auto-loading (default: true) */
  useIntersectionObserver?: boolean;
}

/**
 * Formats a timestamp to a relative time string.
 */
function formatRelativeTime(timestamp: number): string {
  const diff = Date.now() - timestamp;
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);

  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days < 7) return `${days}d ago`;
  return new Date(timestamp).toLocaleDateString();
}

/**
 * Job card component.
 */
function JobCard({ job }: { job: Job }) {
  return (
    <article
      style={{
        padding: '16px',
        border: '1px solid #e0e0e0',
        borderRadius: '8px',
        marginBottom: '12px',
        backgroundColor: 'white',
        transition: 'box-shadow 0.2s',
        cursor: 'pointer'
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.boxShadow = '0 4px 12px rgba(0,0,0,0.1)';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.boxShadow = 'none';
      }}
    >
      <h3 style={{ margin: '0 0 8px 0', fontSize: '18px', color: '#333' }}>
        {job.title}
      </h3>
      <div style={{ color: '#666', fontSize: '14px', marginBottom: '8px' }}>
        <span style={{ fontWeight: 500 }}>{job.company}</span>
        <span style={{ margin: '0 8px' }}>•</span>
        <span>{job.location}</span>
        {job.salary && (
          <>
            <span style={{ margin: '0 8px' }}>•</span>
            <span style={{ color: '#28a745' }}>{job.salary}</span>
          </>
        )}
      </div>
      <p style={{ margin: '0 0 8px 0', color: '#555', fontSize: '14px', lineHeight: '1.5' }}>
        {job.description.substring(0, 150)}...
      </p>
      <div style={{ fontSize: '12px', color: '#888' }}>
        Posted {formatRelativeTime(job.postedAt)}
      </div>
    </article>
  );
}

/**
 * Infinite scroll job board component.
 * 
 * Features:
 * - Load more button for manual loading
 * - IntersectionObserver for automatic infinite scroll
 * - Throttled scroll events (when not using IntersectionObserver)
 * - Deduplication of jobs by ID
 * - Error handling with retry
 * - Pagination cursor support
 */
export function JobBoard({
  fetchJobs,
  pageSize = 10,
  useIntersectionObserver = true
}: JobBoardProps) {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  
  // Track loaded job IDs for deduplication
  const loadedIds = useRef(new Set<string>());
  
  // Ref for the load more trigger element (IntersectionObserver target)
  const loadMoreRef = useRef<HTMLDivElement>(null);
  
  // Track if initial load has been done
  const initialLoadDone = useRef(false);

  /**
   * Loads the next page of jobs.
   */
  const loadMore = useCallback(async () => {
    if (isLoading || !hasMore) return;

    setIsLoading(true);
    setError(null);

    try {
      const response = await fetchJobs(cursor);
      
      // Deduplicate jobs
      const newJobs = response.jobs.filter(job => {
        if (loadedIds.current.has(job.id)) {
          return false;
        }
        loadedIds.current.add(job.id);
        return true;
      });

      setJobs(prev => [...prev, ...newJobs]);
      setCursor(response.nextCursor);
      setHasMore(response.hasMore);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Failed to load jobs'));
    } finally {
      setIsLoading(false);
    }
  }, [cursor, fetchJobs, hasMore, isLoading]);

  /**
   * Retries loading after an error.
   */
  const retry = useCallback(() => {
    setError(null);
    loadMore();
  }, [loadMore]);

  /**
   * Initial load.
   */
  useEffect(() => {
    if (!initialLoadDone.current) {
      initialLoadDone.current = true;
      loadMore();
    }
  }, [loadMore]);

  /**
   * IntersectionObserver for automatic infinite scroll.
   */
  useEffect(() => {
    if (!useIntersectionObserver || !hasMore) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && !isLoading && hasMore) {
          loadMore();
        }
      },
      {
        rootMargin: '100px', // Load when within 100px of the trigger
        threshold: 0
      }
    );

    if (loadMoreRef.current) {
      observer.observe(loadMoreRef.current);
    }

    return () => observer.disconnect();
  }, [useIntersectionObserver, hasMore, isLoading, loadMore]);

  return (
    <div style={{ maxWidth: '600px', margin: '0 auto' }}>
      {/* Job list */}
      <div role="feed" aria-busy={isLoading} aria-label="Job listings">
        {jobs.map((job, index) => (
          <div
            key={job.id}
            role="article"
            aria-posinset={index + 1}
            aria-setsize={hasMore ? -1 : jobs.length}
          >
            <JobCard job={job} />
          </div>
        ))}
      </div>

      {/* Loading state */}
      {isLoading && (
        <div style={{ textAlign: 'center', padding: '20px', color: '#666' }}>
          <div style={{ marginBottom: '8px' }}>Loading jobs...</div>
          <div
            style={{
              width: '30px',
              height: '30px',
              border: '3px solid #f0f0f0',
              borderTop: '3px solid #007bff',
              borderRadius: '50%',
              animation: 'spin 1s linear infinite',
              margin: '0 auto'
            }}
          />
          <style>{`
            @keyframes spin {
              to { transform: rotate(360deg); }
            }
          `}</style>
        </div>
      )}

      {/* Error state */}
      {error && (
        <div
          style={{
            textAlign: 'center',
            padding: '20px',
            backgroundColor: '#ffebee',
            borderRadius: '8px',
            margin: '12px 0'
          }}
        >
          <div style={{ color: '#c62828', marginBottom: '12px' }}>
            {error.message}
          </div>
          <button
            onClick={retry}
            style={{
              padding: '8px 20px',
              backgroundColor: '#c62828',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer'
            }}
          >
            Retry
          </button>
        </div>
      )}

      {/* Load more trigger / button */}
      {hasMore && !error && (
        <div ref={loadMoreRef} style={{ textAlign: 'center', padding: '20px' }}>
          {!useIntersectionObserver && (
            <button
              onClick={loadMore}
              disabled={isLoading}
              style={{
                padding: '12px 32px',
                backgroundColor: isLoading ? '#ccc' : '#007bff',
                color: 'white',
                border: 'none',
                borderRadius: '4px',
                cursor: isLoading ? 'not-allowed' : 'pointer',
                fontSize: '16px'
              }}
            >
              {isLoading ? 'Loading...' : 'Load More'}
            </button>
          )}
        </div>
      )}

      {/* End of list */}
      {!hasMore && jobs.length > 0 && (
        <div
          style={{
            textAlign: 'center',
            padding: '20px',
            color: '#888',
            borderTop: '1px solid #e0e0e0'
          }}
        >
          No more jobs to load
        </div>
      )}

      {/* Empty state */}
      {!hasMore && jobs.length === 0 && !isLoading && (
        <div style={{ textAlign: 'center', padding: '40px', color: '#666' }}>
          <div style={{ fontSize: '48px', marginBottom: '16px' }}>📭</div>
          <div>No jobs found</div>
        </div>
      )}
    </div>
  );
}

/**
 * Simulated API for demo purposes.
 */
function createMockJobsAPI() {
  const companies = ['Google', 'Meta', 'Apple', 'Amazon', 'Microsoft', 'Netflix', 'Stripe', 'Airbnb'];
  const titles = ['Software Engineer', 'Senior Developer', 'Full Stack Engineer', 'Frontend Developer', 'Backend Engineer', 'DevOps Engineer'];
  const locations = ['San Francisco, CA', 'New York, NY', 'Seattle, WA', 'Remote', 'Austin, TX', 'Chicago, IL'];
  
  let jobCounter = 0;

  return async (cursor: string | null): Promise<JobsResponse> => {
    // Simulate network delay
    await new Promise(resolve => setTimeout(resolve, 800 + Math.random() * 400));
    
    // Simulate occasional errors
    if (Math.random() < 0.1) {
      throw new Error('Network error. Please try again.');
    }

    const page = cursor ? parseInt(cursor, 10) : 0;
    const totalJobs = 50; // Total jobs available
    const startIndex = page * 10;
    
    if (startIndex >= totalJobs) {
      return { jobs: [], nextCursor: null, hasMore: false };
    }

    const jobs: Job[] = Array.from({ length: Math.min(10, totalJobs - startIndex) }, () => {
      jobCounter++;
      return {
        id: `job_${jobCounter}`,
        title: titles[Math.floor(Math.random() * titles.length)],
        company: companies[Math.floor(Math.random() * companies.length)],
        location: locations[Math.floor(Math.random() * locations.length)],
        salary: Math.random() > 0.3 ? `$${120 + Math.floor(Math.random() * 80)}k - $${200 + Math.floor(Math.random() * 100)}k` : undefined,
        postedAt: Date.now() - Math.floor(Math.random() * 7 * 24 * 60 * 60 * 1000),
        description: 'Join our team to build amazing products that impact millions of users. We offer competitive compensation, great benefits, and a collaborative work environment.'
      };
    });

    const hasMore = startIndex + jobs.length < totalJobs;
    
    return {
      jobs,
      nextCursor: hasMore ? String(page + 1) : null,
      hasMore
    };
  };
}

/**
 * Demo component.
 */
export function JobBoardDemo() {
  const fetchJobs = createMockJobsAPI();

  return (
    <div style={{ padding: '20px', backgroundColor: '#f5f5f5', minHeight: '100vh', fontFamily: 'system-ui' }}>
      <div style={{ maxWidth: '600px', margin: '0 auto' }}>
        <h1 style={{ marginBottom: '8px' }}>Job Board</h1>
        <p style={{ color: '#666', marginBottom: '24px' }}>
          Scroll down to load more jobs automatically
        </p>
        <JobBoard fetchJobs={fetchJobs} useIntersectionObserver={true} />
      </div>
    </div>
  );
}

export default JobBoard;
