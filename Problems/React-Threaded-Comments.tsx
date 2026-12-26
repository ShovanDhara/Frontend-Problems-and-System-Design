// React Threaded Comments — Nested threaded comments with reply, edit, delete, and collapse

import React, { useState, useCallback, memo } from 'react';

/**
 * Represents a comment in the thread.
 */
interface Comment {
  id: string;
  author: string;
  content: string;
  timestamp: number;
  replies: Comment[];
}

/**
 * Props for the ThreadedComments component.
 */
interface ThreadedCommentsProps {
  /** Initial comments data */
  comments: Comment[];
  /** Current user name for identifying own comments */
  currentUser: string;
  /** Callback when comments change */
  onChange?: (comments: Comment[]) => void;
  /** Maximum nesting depth (default: 10) */
  maxDepth?: number;
}

/**
 * Props for individual comment components.
 */
interface CommentItemProps {
  comment: Comment;
  depth: number;
  maxDepth: number;
  currentUser: string;
  onReply: (parentId: string, content: string) => void;
  onEdit: (id: string, content: string) => void;
  onDelete: (id: string) => void;
}

/**
 * Generates a unique ID for new comments.
 */
function generateId(): string {
  return `comment_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Formats a timestamp to a relative time string.
 */
function formatTime(timestamp: number): string {
  const now = Date.now();
  const diff = now - timestamp;
  
  if (diff < 60000) return 'just now';
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
  if (diff < 604800000) return `${Math.floor(diff / 86400000)}d ago`;
  
  return new Date(timestamp).toLocaleDateString();
}

/**
 * Memoized comment component for performance.
 */
const CommentItem = memo(function CommentItem({
  comment,
  depth,
  maxDepth,
  currentUser,
  onReply,
  onEdit,
  onDelete
}: CommentItemProps) {
  const [isReplying, setIsReplying] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editContent, setEditContent] = useState(comment.content);
  const [replyContent, setReplyContent] = useState('');
  const [isCollapsed, setIsCollapsed] = useState(false);
  
  const isOwnComment = comment.author === currentUser;
  const hasReplies = comment.replies.length > 0;
  const canReply = depth < maxDepth;

  // Handle reply submission
  const handleReplySubmit = useCallback(() => {
    if (replyContent.trim()) {
      onReply(comment.id, replyContent.trim());
      setReplyContent('');
      setIsReplying(false);
    }
  }, [comment.id, replyContent, onReply]);

  // Handle edit submission
  const handleEditSubmit = useCallback(() => {
    if (editContent.trim() && editContent !== comment.content) {
      onEdit(comment.id, editContent.trim());
    }
    setIsEditing(false);
  }, [comment.id, comment.content, editContent, onEdit]);

  // Handle keyboard events
  const handleKeyDown = useCallback((e: React.KeyboardEvent, action: 'reply' | 'edit') => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      if (action === 'reply') handleReplySubmit();
      else handleEditSubmit();
    } else if (e.key === 'Escape') {
      if (action === 'reply') {
        setIsReplying(false);
        setReplyContent('');
      } else {
        setIsEditing(false);
        setEditContent(comment.content);
      }
    }
  }, [handleReplySubmit, handleEditSubmit, comment.content]);

  // Styles
  const commentStyle: React.CSSProperties = {
    marginLeft: depth > 0 ? '24px' : '0',
    borderLeft: depth > 0 ? '2px solid #e0e0e0' : 'none',
    paddingLeft: depth > 0 ? '12px' : '0',
    marginTop: '12px'
  };

  const headerStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    marginBottom: '4px'
  };

  const actionsStyle: React.CSSProperties = {
    display: 'flex',
    gap: '12px',
    marginTop: '8px',
    fontSize: '13px'
  };

  const buttonStyle: React.CSSProperties = {
    background: 'none',
    border: 'none',
    color: '#666',
    cursor: 'pointer',
    padding: '0',
    fontSize: '13px'
  };

  return (
    <div style={commentStyle}>
      {/* Comment header with collapse toggle */}
      <div style={headerStyle}>
        {hasReplies && (
          <button
            onClick={() => setIsCollapsed(!isCollapsed)}
            style={{ ...buttonStyle, fontWeight: 'bold' }}
            aria-expanded={!isCollapsed}
            aria-label={isCollapsed ? 'Expand replies' : 'Collapse replies'}
          >
            {isCollapsed ? '[+]' : '[-]'}
          </button>
        )}
        <span style={{ fontWeight: 'bold', color: '#333' }}>{comment.author}</span>
        <span style={{ color: '#888', fontSize: '13px' }}>
          {formatTime(comment.timestamp)}
        </span>
      </div>

      {/* Comment content or edit form */}
      {isEditing ? (
        <div>
          <textarea
            value={editContent}
            onChange={(e) => setEditContent(e.target.value)}
            onKeyDown={(e) => handleKeyDown(e, 'edit')}
            style={{
              width: '100%',
              minHeight: '80px',
              padding: '8px',
              fontSize: '14px',
              borderRadius: '4px',
              border: '1px solid #ccc'
            }}
            autoFocus
          />
          <div style={{ marginTop: '8px', display: 'flex', gap: '8px' }}>
            <button
              onClick={handleEditSubmit}
              style={{
                padding: '6px 12px',
                backgroundColor: '#007bff',
                color: 'white',
                border: 'none',
                borderRadius: '4px',
                cursor: 'pointer'
              }}
            >
              Save
            </button>
            <button
              onClick={() => {
                setIsEditing(false);
                setEditContent(comment.content);
              }}
              style={{
                padding: '6px 12px',
                backgroundColor: '#f0f0f0',
                border: 'none',
                borderRadius: '4px',
                cursor: 'pointer'
              }}
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div style={{ color: '#333', lineHeight: '1.5', whiteSpace: 'pre-wrap' }}>
          {comment.content}
        </div>
      )}

      {/* Action buttons */}
      {!isEditing && (
        <div style={actionsStyle}>
          {canReply && (
            <button style={buttonStyle} onClick={() => setIsReplying(!isReplying)}>
              Reply
            </button>
          )}
          {isOwnComment && (
            <>
              <button style={buttonStyle} onClick={() => setIsEditing(true)}>
                Edit
              </button>
              <button
                style={{ ...buttonStyle, color: '#dc3545' }}
                onClick={() => onDelete(comment.id)}
              >
                Delete
              </button>
            </>
          )}
        </div>
      )}

      {/* Reply form */}
      {isReplying && (
        <div style={{ marginTop: '12px', marginLeft: '24px' }}>
          <textarea
            value={replyContent}
            onChange={(e) => setReplyContent(e.target.value)}
            onKeyDown={(e) => handleKeyDown(e, 'reply')}
            placeholder="Write a reply..."
            style={{
              width: '100%',
              minHeight: '80px',
              padding: '8px',
              fontSize: '14px',
              borderRadius: '4px',
              border: '1px solid #ccc'
            }}
            autoFocus
          />
          <div style={{ marginTop: '8px', display: 'flex', gap: '8px' }}>
            <button
              onClick={handleReplySubmit}
              disabled={!replyContent.trim()}
              style={{
                padding: '6px 12px',
                backgroundColor: replyContent.trim() ? '#007bff' : '#ccc',
                color: 'white',
                border: 'none',
                borderRadius: '4px',
                cursor: replyContent.trim() ? 'pointer' : 'not-allowed'
              }}
            >
              Reply
            </button>
            <button
              onClick={() => {
                setIsReplying(false);
                setReplyContent('');
              }}
              style={{
                padding: '6px 12px',
                backgroundColor: '#f0f0f0',
                border: 'none',
                borderRadius: '4px',
                cursor: 'pointer'
              }}
            >
              Cancel
            </button>
          </div>
          <div style={{ fontSize: '12px', color: '#888', marginTop: '4px' }}>
            Press Cmd/Ctrl+Enter to submit, Esc to cancel
          </div>
        </div>
      )}

      {/* Nested replies */}
      {!isCollapsed && hasReplies && (
        <div>
          {comment.replies.map(reply => (
            <CommentItem
              key={reply.id}
              comment={reply}
              depth={depth + 1}
              maxDepth={maxDepth}
              currentUser={currentUser}
              onReply={onReply}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))}
        </div>
      )}

      {/* Collapsed indicator */}
      {isCollapsed && hasReplies && (
        <div style={{ color: '#888', fontSize: '13px', marginTop: '8px', marginLeft: '24px' }}>
          {comment.replies.length} {comment.replies.length === 1 ? 'reply' : 'replies'} hidden
        </div>
      )}
    </div>
  );
});

/**
 * Recursively updates a comment in the tree.
 */
function updateCommentInTree(
  comments: Comment[],
  targetId: string,
  updater: (comment: Comment) => Comment | null
): Comment[] {
  return comments.reduce<Comment[]>((acc, comment) => {
    if (comment.id === targetId) {
      const updated = updater(comment);
      if (updated) acc.push(updated);
    } else {
      acc.push({
        ...comment,
        replies: updateCommentInTree(comment.replies, targetId, updater)
      });
    }
    return acc;
  }, []);
}

/**
 * Adds a reply to a comment.
 */
function addReplyToComment(
  comments: Comment[],
  parentId: string,
  newComment: Comment
): Comment[] {
  return comments.map(comment => {
    if (comment.id === parentId) {
      return {
        ...comment,
        replies: [...comment.replies, newComment]
      };
    }
    return {
      ...comment,
      replies: addReplyToComment(comment.replies, parentId, newComment)
    };
  });
}

/**
 * ThreadedComments component - main container.
 */
export function ThreadedComments({
  comments: initialComments,
  currentUser,
  onChange,
  maxDepth = 10
}: ThreadedCommentsProps) {
  const [comments, setComments] = useState<Comment[]>(initialComments);
  const [newCommentContent, setNewCommentContent] = useState('');

  // Add a top-level comment
  const handleAddComment = useCallback(() => {
    if (!newCommentContent.trim()) return;
    
    const newComment: Comment = {
      id: generateId(),
      author: currentUser,
      content: newCommentContent.trim(),
      timestamp: Date.now(),
      replies: []
    };
    
    setComments(prev => {
      const updated = [...prev, newComment];
      onChange?.(updated);
      return updated;
    });
    setNewCommentContent('');
  }, [newCommentContent, currentUser, onChange]);

  // Add a reply to a comment
  const handleReply = useCallback((parentId: string, content: string) => {
    const newReply: Comment = {
      id: generateId(),
      author: currentUser,
      content,
      timestamp: Date.now(),
      replies: []
    };
    
    setComments(prev => {
      const updated = addReplyToComment(prev, parentId, newReply);
      onChange?.(updated);
      return updated;
    });
  }, [currentUser, onChange]);

  // Edit a comment
  const handleEdit = useCallback((id: string, content: string) => {
    setComments(prev => {
      const updated = updateCommentInTree(prev, id, comment => ({
        ...comment,
        content
      }));
      onChange?.(updated);
      return updated;
    });
  }, [onChange]);

  // Delete a comment
  const handleDelete = useCallback((id: string) => {
    setComments(prev => {
      const updated = updateCommentInTree(prev, id, () => null);
      onChange?.(updated);
      return updated;
    });
  }, [onChange]);

  return (
    <div style={{ fontFamily: 'system-ui, -apple-system, sans-serif', fontSize: '14px' }}>
      {/* New comment form */}
      <div style={{ marginBottom: '24px' }}>
        <textarea
          value={newCommentContent}
          onChange={(e) => setNewCommentContent(e.target.value)}
          placeholder="Write a comment..."
          style={{
            width: '100%',
            minHeight: '100px',
            padding: '12px',
            fontSize: '14px',
            borderRadius: '4px',
            border: '1px solid #ccc',
            resize: 'vertical'
          }}
        />
        <button
          onClick={handleAddComment}
          disabled={!newCommentContent.trim()}
          style={{
            marginTop: '8px',
            padding: '8px 16px',
            backgroundColor: newCommentContent.trim() ? '#007bff' : '#ccc',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: newCommentContent.trim() ? 'pointer' : 'not-allowed'
          }}
        >
          Add Comment
        </button>
      </div>

      {/* Comments list */}
      <div>
        {comments.length === 0 ? (
          <div style={{ color: '#888', textAlign: 'center', padding: '40px' }}>
            No comments yet. Be the first to comment!
          </div>
        ) : (
          comments.map(comment => (
            <CommentItem
              key={comment.id}
              comment={comment}
              depth={0}
              maxDepth={maxDepth}
              currentUser={currentUser}
              onReply={handleReply}
              onEdit={handleEdit}
              onDelete={handleDelete}
            />
          ))
        )}
      </div>
    </div>
  );
}

/**
 * Demo component with sample data.
 */
export function ThreadedCommentsDemo() {
  const sampleComments: Comment[] = [
    {
      id: '1',
      author: 'Alice',
      content: 'This is a great article! Really enjoyed reading it.',
      timestamp: Date.now() - 3600000,
      replies: [
        {
          id: '2',
          author: 'Bob',
          content: 'I agree! The examples were particularly helpful.',
          timestamp: Date.now() - 3000000,
          replies: [
            {
              id: '3',
              author: 'Alice',
              content: 'Thanks Bob! Did you try the code samples?',
              timestamp: Date.now() - 2400000,
              replies: []
            }
          ]
        }
      ]
    },
    {
      id: '4',
      author: 'Charlie',
      content: 'Could you elaborate more on the performance optimizations?',
      timestamp: Date.now() - 1800000,
      replies: []
    }
  ];

  return (
    <div style={{ padding: '20px', maxWidth: '700px' }}>
      <h2>Threaded Comments</h2>
      <ThreadedComments
        comments={sampleComments}
        currentUser="Alice"
        onChange={(comments) => console.log('Comments updated:', comments)}
      />
    </div>
  );
}

export default ThreadedComments;
