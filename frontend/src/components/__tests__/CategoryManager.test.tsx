import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import CategoryManager from '../CategoryManager';

// Mock fetch
global.fetch = jest.fn();

const mockCategories = [
  {
    id: 'cat-1',
    name: 'Custom Category 1',
    type: 'custom',
    description: 'A custom category',
    createdAt: '2024-01-01T00:00:00Z'
  },
  {
    id: 'cat-2',
    name: 'Tutorial Category',
    type: 'tutorial',
    subcategory: 'programming',
    createdAt: '2024-01-02T00:00:00Z'
  }
];

const mockStats = [
  { categoryId: 'cat-1', name: 'Custom Category 1', postCount: 5 },
  { categoryId: 'cat-2', name: 'Tutorial Category', postCount: 3 }
];

describe('CategoryManager', () => {
  beforeEach(() => {
    (fetch as jest.Mock).mockClear();
  });

  const defaultProps = {
    isOpen: true,
    onClose: jest.fn(),
    onCategoryCreated: jest.fn(),
    onCategoryUpdated: jest.fn(),
    onCategoryDeleted: jest.fn()
  };

  it('renders when open', async () => {
    (fetch as jest.Mock)
      .mockResolvedValueOnce({
        json: () => Promise.resolve({ success: true, data: mockCategories })
      })
      .mockResolvedValueOnce({
        json: () => Promise.resolve({ success: true, data: mockStats })
      });

    render(<CategoryManager {...defaultProps} />);

    expect(screen.getByText('Category Management')).toBeInTheDocument();
    expect(screen.getByText('+ Create New Category')).toBeInTheDocument();
    expect(screen.getByText('🧹 Cleanup Unused')).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('Custom Category 1')).toBeInTheDocument();
      expect(screen.getByText('Tutorial Category')).toBeInTheDocument();
    });
  });

  it('does not render when closed', () => {
    render(<CategoryManager {...defaultProps} isOpen={false} />);
    expect(screen.queryByText('Category Management')).not.toBeInTheDocument();
  });

  it('loads categories and stats on open', async () => {
    (fetch as jest.Mock)
      .mockResolvedValueOnce({
        json: () => Promise.resolve({ success: true, data: mockCategories })
      })
      .mockResolvedValueOnce({
        json: () => Promise.resolve({ success: true, data: mockStats })
      });

    render(<CategoryManager {...defaultProps} />);

    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith('/api/categories');
      expect(fetch).toHaveBeenCalledWith('/api/categories/stats');
    });
  });

  it('shows create form when create button is clicked', async () => {
    (fetch as jest.Mock)
      .mockResolvedValueOnce({
        json: () => Promise.resolve({ success: true, data: [] })
      })
      .mockResolvedValueOnce({
        json: () => Promise.resolve({ success: true, data: [] })
      });

    render(<CategoryManager {...defaultProps} />);

    // Wait for loading to complete
    await waitFor(() => {
      expect(screen.queryByText('Loading categories...')).not.toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('+ Create New Category'));

    expect(screen.getByText('Create New Category')).toBeInTheDocument();
    expect(screen.getByLabelText('Name *')).toBeInTheDocument();
    expect(screen.getByLabelText('Type')).toBeInTheDocument();
  });

  it('validates form input', async () => {
    (fetch as jest.Mock)
      .mockResolvedValueOnce({
        json: () => Promise.resolve({ success: true, data: [] })
      })
      .mockResolvedValueOnce({
        json: () => Promise.resolve({ success: true, data: [] })
      });

    render(<CategoryManager {...defaultProps} />);

    // Wait for loading to complete
    await waitFor(() => {
      expect(screen.queryByText('Loading categories...')).not.toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('+ Create New Category'));

    // Try to submit empty form
    fireEvent.click(screen.getByText('Create Category'));

    await waitFor(() => {
      expect(screen.getByText('Category name is required')).toBeInTheDocument();
    });
  });

  it('creates new category successfully', async () => {
    (fetch as jest.Mock)
      .mockResolvedValueOnce({
        json: () => Promise.resolve({ success: true, data: [] })
      })
      .mockResolvedValueOnce({
        json: () => Promise.resolve({ success: true, data: [] })
      })
      .mockResolvedValueOnce({
        json: () => Promise.resolve({
          success: true,
          data: { id: 'new-cat', name: 'New Category', type: 'custom' }
        })
      })
      .mockResolvedValueOnce({
        json: () => Promise.resolve({ success: true, data: [] })
      })
      .mockResolvedValueOnce({
        json: () => Promise.resolve({ success: true, data: [] })
      });

    render(<CategoryManager {...defaultProps} />);

    // Wait for loading to complete
    await waitFor(() => {
      expect(screen.queryByText('Loading categories...')).not.toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('+ Create New Category'));

    // Fill form
    fireEvent.change(screen.getByLabelText('Name *'), {
      target: { value: 'New Category' }
    });
    fireEvent.change(screen.getByLabelText('Description'), {
      target: { value: 'A new category' }
    });

    // Submit form
    fireEvent.click(screen.getByText('Create Category'));

    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith('/api/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'New Category',
          type: 'custom',
          description: 'A new category'
        })
      });
      expect(defaultProps.onCategoryCreated).toHaveBeenCalled();
    });
  });

  it('edits existing category', async () => {
    (fetch as jest.Mock)
      .mockResolvedValueOnce({
        json: () => Promise.resolve({ success: true, data: mockCategories })
      })
      .mockResolvedValueOnce({
        json: () => Promise.resolve({ success: true, data: mockStats })
      });

    render(<CategoryManager {...defaultProps} />);

    await waitFor(() => {
      expect(screen.getByText('Custom Category 1')).toBeInTheDocument();
    });

    // Click edit button
    const editButtons = screen.getAllByText('Edit');
    fireEvent.click(editButtons[0]);

    expect(screen.getByText('Edit Category')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Custom Category 1')).toBeInTheDocument();
  });

  it('deletes category with confirmation', async () => {
    const mockStatsNoPosts = [
      { categoryId: 'cat-1', name: 'Custom Category 1', postCount: 0 },
      { categoryId: 'cat-2', name: 'Tutorial Category', postCount: 3 }
    ];

    (fetch as jest.Mock)
      .mockResolvedValueOnce({
        json: () => Promise.resolve({ success: true, data: mockCategories })
      })
      .mockResolvedValueOnce({
        json: () => Promise.resolve({ success: true, data: mockStatsNoPosts })
      })
      .mockResolvedValueOnce({
        json: () => Promise.resolve({ success: true, data: { deleted: true } })
      })
      .mockResolvedValueOnce({
        json: () => Promise.resolve({ success: true, data: mockCategories.slice(1) })
      })
      .mockResolvedValueOnce({
        json: () => Promise.resolve({ success: true, data: mockStatsNoPosts.slice(1) })
      });

    // Mock window.confirm
    window.confirm = jest.fn(() => true);

    render(<CategoryManager {...defaultProps} />);

    await waitFor(() => {
      expect(screen.getByText('Custom Category 1')).toBeInTheDocument();
    });

    // Click delete button
    const deleteButtons = screen.getAllByText('Delete');
    fireEvent.click(deleteButtons[0]);

    await waitFor(() => {
      expect(window.confirm).toHaveBeenCalledWith(
        'Are you sure you want to delete the category "Custom Category 1"?'
      );
      expect(fetch).toHaveBeenCalledWith('/api/categories/cat-1', {
        method: 'DELETE'
      });
      expect(defaultProps.onCategoryDeleted).toHaveBeenCalledWith('cat-1');
    });
  });

  it('prevents deletion of categories with posts', async () => {
    (fetch as jest.Mock)
      .mockResolvedValueOnce({
        json: () => Promise.resolve({ success: true, data: mockCategories })
      })
      .mockResolvedValueOnce({
        json: () => Promise.resolve({ success: true, data: mockStats })
      });

    render(<CategoryManager {...defaultProps} />);

    await waitFor(() => {
      expect(screen.getByText('Custom Category 1')).toBeInTheDocument();
    });

    // The delete button should be disabled for categories with posts
    const deleteButtons = screen.getAllByText('Delete');
    expect(deleteButtons[0]).toBeDisabled();
    expect(deleteButtons[0]).toHaveAttribute('title', 'Cannot delete category with assigned posts');
  });

  it('cleans up unused categories', async () => {
    (fetch as jest.Mock)
      .mockResolvedValueOnce({
        json: () => Promise.resolve({ success: true, data: [] })
      })
      .mockResolvedValueOnce({
        json: () => Promise.resolve({ success: true, data: [] })
      })
      .mockResolvedValueOnce({
        json: () => Promise.resolve({ success: true, data: { removedCount: 2 } })
      })
      .mockResolvedValueOnce({
        json: () => Promise.resolve({ success: true, data: [] })
      })
      .mockResolvedValueOnce({
        json: () => Promise.resolve({ success: true, data: [] })
      });

    // Mock window.confirm and alert
    window.confirm = jest.fn(() => true);
    window.alert = jest.fn();

    render(<CategoryManager {...defaultProps} />);

    // Wait for loading to complete
    await waitFor(() => {
      expect(screen.queryByText('Loading categories...')).not.toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('🧹 Cleanup Unused'));

    await waitFor(() => {
      expect(window.confirm).toHaveBeenCalledWith(
        'Are you sure you want to remove all unused custom categories? This action cannot be undone.'
      );
      expect(fetch).toHaveBeenCalledWith('/api/categories/cleanup', {
        method: 'POST'
      });
      expect(window.alert).toHaveBeenCalledWith('Removed 2 unused categories.');
    });
  });

  it('handles API errors gracefully', async () => {
    (fetch as jest.Mock)
      .mockRejectedValueOnce(new Error('Network error'));

    render(<CategoryManager {...defaultProps} />);

    await waitFor(() => {
      expect(screen.getByText('Network error')).toBeInTheDocument();
    });
  });

  it('closes when close button is clicked', async () => {
    (fetch as jest.Mock)
      .mockResolvedValueOnce({
        json: () => Promise.resolve({ success: true, data: [] })
      })
      .mockResolvedValueOnce({
        json: () => Promise.resolve({ success: true, data: [] })
      });

    render(<CategoryManager {...defaultProps} />);

    fireEvent.click(screen.getByText('×'));
    expect(defaultProps.onClose).toHaveBeenCalled();
  });
});