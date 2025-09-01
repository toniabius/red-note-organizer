import React, { useState, useEffect } from 'react';
import './TodoForm.css';

interface TodoFormData {
  title: string;
  content: string;
  deadline?: Date;
  priority?: number;
}

interface TodoFormProps {
  isOpen: boolean;
  todo?: {
    id: string;
    title: string;
    content: string;
    deadline?: Date;
    priority?: number;
  } | null;
  onClose: () => void;
  onSave: (data: TodoFormData) => void;
}

const TodoForm: React.FC<TodoFormProps> = ({ isOpen, todo, onClose, onSave }) => {
  const [formData, setFormData] = useState<TodoFormData>({
    title: '',
    content: '',
    deadline: undefined,
    priority: 1,
  });

  useEffect(() => {
    if (todo) {
      setFormData({
        title: todo.title,
        content: todo.content,
        deadline: todo.deadline,
        priority: todo.priority || 1,
      });
    } else {
      setFormData({
        title: '',
        content: '',
        deadline: undefined,
        priority: 1,
      });
    }
  }, [todo, isOpen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title.trim()) {
      alert('Please enter a title');
      return;
    }
    onSave(formData);
  };

  const handleDeadlineChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setFormData(prev => ({
      ...prev,
      deadline: value ? new Date(value) : undefined,
    }));
  };

  if (!isOpen) return null;

  return (
    <div className="todo-form-overlay">
      <div className="todo-form-modal">
        <div className="todo-form-header">
          <h3>{todo ? 'Edit Todo' : 'Add New Todo'}</h3>
          <button className="close-button" onClick={onClose}>×</button>
        </div>

        <form onSubmit={handleSubmit} className="todo-form">
          <div className="form-group">
            <label htmlFor="todo-title">Title *</label>
            <input
              id="todo-title"
              type="text"
              value={formData.title}
              onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
              placeholder="Enter todo title..."
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="todo-content">Description</label>
            <textarea
              id="todo-content"
              value={formData.content}
              onChange={(e) => setFormData(prev => ({ ...prev, content: e.target.value }))}
              placeholder="Enter todo description..."
              rows={4}
            />
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="todo-deadline">Deadline</label>
              <input
                id="todo-deadline"
                type="date"
                value={formData.deadline ? formData.deadline.toISOString().split('T')[0] : ''}
                onChange={handleDeadlineChange}
                min={new Date().toISOString().split('T')[0]}
              />
            </div>

            <div className="form-group">
              <label htmlFor="todo-priority">Priority</label>
              <select
                id="todo-priority"
                value={formData.priority || 1}
                onChange={(e) => setFormData(prev => ({ ...prev, priority: parseInt(e.target.value) }))}
              >
                <option value={1}>Low (★)</option>
                <option value={2}>Medium (★★)</option>
                <option value={3}>High (★★★)</option>
              </select>
            </div>
          </div>

          <div className="form-actions">
            <button type="button" onClick={onClose} className="cancel-button">
              Cancel
            </button>
            <button type="submit" className="save-button">
              {todo ? 'Update Todo' : 'Add Todo'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default TodoForm;