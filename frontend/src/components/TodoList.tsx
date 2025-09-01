import React, { useState, useEffect } from 'react';
import { CategorizedPost } from '../../../shared/src/types/RedNotePost';
import { ApiResponse } from '../../../shared/src/types/ApiTypes';
import PostDetail from './PostDetail';
import TodoForm from './TodoForm';
import './TodoList.css';

interface TodoListProps {
  searchQuery?: string;
}

interface TodoItem extends CategorizedPost {
  deadline?: Date;
  priority?: number;
}

const TodoList: React.FC<TodoListProps> = ({ searchQuery = '' }) => {
  const [todos, setTodos] = useState<TodoItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [sortBy, setSortBy] = useState<'deadline' | 'priority' | 'created'>('deadline');
  const [filterBy, setFilterBy] = useState<'all' | 'pending' | 'completed'>('all');
  const [selectedPost, setSelectedPost] = useState<CategorizedPost | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [showAddTodo, setShowAddTodo] = useState(false);
  const [editingTodo, setEditingTodo] = useState<TodoItem | null>(null);

  useEffect(() => {
    fetchTodos();
  }, []);

  const fetchTodos = async () => {
    try {
      const response = await fetch('/api/posts?category=todo');
      const result: ApiResponse<{ items: TodoItem[]; total: number; page: number; limit: number; totalPages: number }> = await response.json();
      if (result.success && result.data && result.data.items) {
        setTodos(result.data.items);
      }
    } catch (error) {
      console.error('Failed to fetch todos:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleComplete = async (todoId: string, completed: boolean) => {
    try {
      const endpoint = completed ? `/api/todos/${todoId}/complete` : `/api/todos/${todoId}/incomplete`;
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (response.ok) {
        const result: ApiResponse<TodoItem> = await response.json();
        if (result.success && result.data) {
          setTodos(prev => prev.map(todo => 
            todo.id === todoId ? result.data! : todo
          ));
        }
      }
    } catch (error) {
      console.error('Failed to update todo:', error);
    }
  };

  const sortTodos = (todos: TodoItem[]) => {
    return [...todos].sort((a, b) => {
      switch (sortBy) {
        case 'deadline':
          if (!a.deadline && !b.deadline) return 0;
          if (!a.deadline) return 1;
          if (!b.deadline) return -1;
          return new Date(a.deadline).getTime() - new Date(b.deadline).getTime();
        case 'priority':
          return (b.priority || 0) - (a.priority || 0);
        case 'created':
          return new Date(b.saveDate).getTime() - new Date(a.saveDate).getTime();
        default:
          return 0;
      }
    });
  };

  const filterTodos = (todos: TodoItem[]) => {
    let filtered = todos;

    // Filter by completion status
    if (filterBy === 'pending') {
      filtered = filtered.filter(todo => !todo.isCompleted);
    } else if (filterBy === 'completed') {
      filtered = filtered.filter(todo => todo.isCompleted);
    }

    // Filter by search query
    if (searchQuery) {
      filtered = filtered.filter(todo =>
        todo.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        todo.content.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    return filtered;
  };

  const getDeadlineStatus = (deadline?: Date) => {
    if (!deadline) return null;
    
    const now = new Date();
    const deadlineDate = new Date(deadline);
    const diffDays = Math.ceil((deadlineDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    
    if (diffDays < 0) return 'overdue';
    if (diffDays === 0) return 'today';
    if (diffDays <= 3) return 'soon';
    return 'upcoming';
  };

  const formatDeadline = (deadline?: Date) => {
    if (!deadline) return null;
    
    const deadlineDate = new Date(deadline);
    const now = new Date();
    const diffDays = Math.ceil((deadlineDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    
    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Tomorrow';
    if (diffDays === -1) return 'Yesterday';
    if (diffDays < -1) return `${Math.abs(diffDays)} days ago`;
    if (diffDays > 1) return `In ${diffDays} days`;
    
    return deadlineDate.toLocaleDateString();
  };

  const handlePostClick = (todo: TodoItem) => {
    setSelectedPost(todo);
    setIsDetailOpen(true);
  };

  const handlePostUpdate = (updatedPost: CategorizedPost) => {
    setTodos(prev => prev.map(todo => 
      todo.id === updatedPost.id ? { ...todo, ...updatedPost } : todo
    ));
    setIsDetailOpen(false);
    setSelectedPost(null);
  };

  const handleAddTodo = async (todoData: {
    title: string;
    content: string;
    deadline?: Date;
    priority?: number;
  }) => {
    try {
      const response = await fetch('/api/todos/standalone', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(todoData),
      });

      if (response.ok) {
        const result: ApiResponse<TodoItem> = await response.json();
        if (result.success && result.data) {
          setTodos(prev => [result.data!, ...prev]);
          setShowAddTodo(false);
        }
      }
    } catch (error) {
      console.error('Failed to add todo:', error);
    }
  };

  const handleEditTodo = async (todoId: string, updates: Partial<TodoItem & { title?: string; content?: string }>) => {
    try {
      const response = await fetch(`/api/todos/${todoId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(updates),
      });

      if (response.ok) {
        const result: ApiResponse<TodoItem> = await response.json();
        if (result.success && result.data) {
          setTodos(prev => prev.map(todo => 
            todo.id === todoId ? result.data! : todo
          ));
          setEditingTodo(null);
        }
      }
    } catch (error) {
      console.error('Failed to update todo:', error);
    }
  };

  const handleDeleteTodo = async (todoId: string) => {
    if (!window.confirm('Are you sure you want to delete this todo?')) {
      return;
    }

    try {
      const response = await fetch(`/api/todos/${todoId}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        setTodos(prev => prev.filter(todo => todo.id !== todoId));
      }
    } catch (error) {
      console.error('Failed to delete todo:', error);
    }
  };

  const processedTodos = sortTodos(filterTodos(todos));

  if (loading) {
    return (
      <div className="todo-list-loading">
        <div className="loading-spinner"></div>
        <p>Loading todos...</p>
      </div>
    );
  }

  return (
    <div className="todo-list">
      <div className="todo-list-header">
        <h2>To-Do List</h2>
        <button 
          className="add-todo-button"
          onClick={() => setShowAddTodo(true)}
        >
          + Add Todo
        </button>
        <div className="todo-controls">
          <div className="sort-controls">
            <label htmlFor="sort-by">Sort by:</label>
            <select
              id="sort-by"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
            >
              <option value="deadline">Deadline</option>
              <option value="priority">Priority</option>
              <option value="created">Date Added</option>
            </select>
          </div>
          
          <div className="filter-controls">
            <label htmlFor="filter-by">Show:</label>
            <select
              id="filter-by"
              value={filterBy}
              onChange={(e) => setFilterBy(e.target.value as any)}
            >
              <option value="all">All Items</option>
              <option value="pending">Pending</option>
              <option value="completed">Completed</option>
            </select>
          </div>
        </div>
      </div>

      {processedTodos.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">✓</div>
          <h3>No todos found</h3>
          <p>
            {searchQuery 
              ? `No todos match "${searchQuery}"`
              : filterBy === 'completed' 
                ? "No completed todos yet"
                : "No pending todos. Great job!"
            }
          </p>
        </div>
      ) : (
        <div className="todo-items">
          {processedTodos.map(todo => (
            <div
              key={todo.id}
              className={`todo-item ${todo.isCompleted ? 'completed' : ''} ${getDeadlineStatus(todo.deadline) || ''}`}
            >
              <div className="todo-checkbox">
                <input
                  type="checkbox"
                  checked={todo.isCompleted || false}
                  onChange={(e) => handleToggleComplete(todo.id, e.target.checked)}
                  id={`todo-${todo.id}`}
                />
                <label htmlFor={`todo-${todo.id}`} className="checkbox-label">
                  <span className="checkmark"></span>
                </label>
              </div>

              <div className="todo-content" onClick={() => handlePostClick(todo)}>
                <div className="todo-header">
                  <h3 className="todo-title">{todo.title}</h3>
                  {todo.priority && todo.priority > 0 && (
                    <div className="priority-indicator">
                      {'★'.repeat(Math.min(todo.priority, 3))}
                    </div>
                  )}
                </div>

                <p className="todo-description">
                  {todo.content.length > 150 
                    ? `${todo.content.substring(0, 150)}...`
                    : todo.content
                  }
                </p>

                <div className="todo-meta">
                  {todo.deadline && (
                    <div className={`deadline ${getDeadlineStatus(todo.deadline)}`}>
                      <span className="deadline-icon">📅</span>
                      <span className="deadline-text">{formatDeadline(todo.deadline)}</span>
                    </div>
                  )}
                  
                  <div className="todo-source">
                    <a 
                      href={todo.sourceUrl} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="source-link"
                    >
                      View Original →
                    </a>
                  </div>
                </div>

                {todo.customNotes && (
                  <div className="custom-notes">
                    <strong>Notes:</strong> {todo.customNotes}
                  </div>
                )}

                {todo.isCompleted && todo.completedAt && (
                  <div className="completion-info">
                    Completed on {new Date(todo.completedAt).toLocaleDateString()}
                  </div>
                )}
              </div>

              <div className="todo-actions">
                <button
                  className="edit-button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setEditingTodo(todo);
                  }}
                  title="Edit todo"
                >
                  ✏️
                </button>
                <button
                  className="delete-button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDeleteTodo(todo.id);
                  }}
                  title="Delete todo"
                >
                  🗑️
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <PostDetail
        post={selectedPost}
        isOpen={isDetailOpen}
        onClose={() => {
          setIsDetailOpen(false);
          setSelectedPost(null);
        }}
        onPostUpdate={handlePostUpdate}
      />

      <TodoForm
        isOpen={showAddTodo || editingTodo !== null}
        todo={editingTodo}
        onClose={() => {
          setShowAddTodo(false);
          setEditingTodo(null);
        }}
        onSave={editingTodo ? 
          (updates) => handleEditTodo(editingTodo.id, updates) :
          handleAddTodo
        }
      />
    </div>
  );
};

export default TodoList;