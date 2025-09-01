import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import BulkCategorization from '../BulkCategorization';
import { CategorizedPost } from '../../../../shared/src/types/RedNotePost';

// Mock fetch
global.fetch = jest.fn();

const mockPosts: CategorizedPost[] = [
  {
    id: 'post-1',
    title: 'Test Post 1',
    content: 'This is a test post about cooking',
    author: 'Test Author',
    publishDate: new Date('2024-01-01'),
    saveDate: new Date('2024-01-01'),
    sourceUrl: 'https://example.com/1',
    category: {
      id: 'cat-1',
      name: 'Tutorial',
      type: 'tutorial'
    }
  },
  {
    id: 'post-2',
    title: 'Test Post 2',
    content: 'This is a test post about todo items',
    author: 'Test Author',
    publishDate: new Date('2024-01-02'),
    saveDate: new Date('2024-01-02'),
    sourceUrl: 'https://example.com/2',
    category: {
      id: 'cat-2',
      name: 'To-Do',
      type: 'todo'
    }
  }
];

const mockCategories = [
  {
    id: 'cat-1',
    name: 'Tutorial',
    type: 'tutorial'
  },
  {
    id: 'cat-2',
    name: 'To-Do',
    type: 'todo'
  },
  {
    id: 'cat-3',
    name: 'Custom Category',
    type: 'custom'
  }
];

describe('BulkCategorization', () => {
  beforeEach(() => {
    (fetch as jest.Mock).mockClear();
  });

  const defaultProps = {
    isOpen: true,
    onClose: jest.fn(),
    posts: mockPosts,
    onPostsRecategorized: jest.fn()
  };

  it('renders when open', async () => {
    (fetch as jest.Mock).mockResolvedValueOnce({
      json: () => Promise.resolve({ success: true, data: mockCategories })
    });

    render(<BulkCategorization {...defaultProps} />);

    expect(screen.getByText('Bulk Categorization')).toBeInTheDocument();
    expect(screen.getByText('0 posts selected')).toBeInTheDocument();
    expect(screen.getByText('Select All Visible')).toBeInTheDocument();
  });

  it('does not render when closed', () => {
    render(<BulkCategorization {...defaultProps} isOpen={false} />);
    expect(screen.queryByText('Bulk Categorization')).not.toBeInTheDocument();
  });

  it('loads categories on open', async () => {
    (fetch as jest.Mock).mockResolvedValueOnce({
      json: () => Promise.resolve({ success: true, data: mockCategories })
    });

    render(<BulkCategorization {...defaultProps} />);

    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith('/api/categories');
    });
  });

  it('displays posts correctly', async () => {
    (fetch as jest.Mock).mockResolvedValueOnce({
      json: () => Promise.resolve({ success: true, data: mockCategories })
    });

    render(<BulkCategorization {...defaultProps} />);

    await waitFor(() => {
      expect(screen.getByText('Test Post 1')).toBeInTheDocument();
      expect(screen.getByText('Test Post 2')).toBeInTheDocument();
      expect(screen.getByText('Posts (2)')).toBeInTheDocument();
    });
  });

  it('allows selecting and deselecting posts', async () => {
    (fetch as jest.Mock).mockResolvedValueOnce({
      json: () => Promise.resolve({ success: true, data: mockCategories })
    });

    render(<BulkCategorization {...defaultProps} />);

    await waitFor(() => {
      expect(screen.getByText('Test Post 1')).toBeInTheDocument();
    });

    // Select first post
    const checkboxes = screen.getAllByRole('checkbox');
    fireEvent.click(checkboxes[0]);

    expect(screen.getByText('1 posts selected')).toBeInTheDocument();

    // Deselect first post
    fireEvent.click(checkboxes[0]);

    expect(screen.getByText('0 posts selected')).toBeInTheDocument();
  });

  it('allows selecting all posts', async () => {
    (fetch as jest.Mock).mockResolvedValueOnce({
      json: () => Promise.resolve({ success: true, data: mockCategories })
    });

    render(<BulkCategorization {...defaultProps} />);

    await waitFor(() => {
      expect(screen.getByText('Select All Visible')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('Select All Visible'));

    expect(screen.getByText('2 posts selected')).toBeInTheDocument();
    expect(screen.getByText('Deselect All')).toBeInTheDocument();
  });

  it('filters posts by search query', async () => {
    (fetch as jest.Mock).mockResolvedValueOnce({
      json: () => Promise.resolve({ success: true, data: mockCategories })
    });

    render(<BulkCategorization {...defaultProps} />);

    await waitFor(() => {
      expect(screen.getByText('Posts (2)')).toBeInTheDocument();
    });

    // Search for "cooking"
    const searchInput = screen.getByPlaceholderText('Search posts...');
    fireEvent.change(searchInput, { target: { value: 'cooking' } });

    expect(screen.getByText('Posts (1)')).toBeInTheDocument();
    expect(screen.getByText('Test Post 1')).toBeInTheDocument();
    expect(screen.queryByText('Test Post 2')).not.toBeInTheDocument();
  });

  it('filters posts by category', async () => {
    (fetch as jest.Mock).mockResolvedValueOnce({
      json: () => Promise.resolve({ success: true, data: mockCategories })
    });

    render(<BulkCategorization {...defaultProps} />);

    await waitFor(() => {
      expect(screen.getByText('Posts (2)')).toBeInTheDocument();
    });

    // Filter by todo category
    const categoryFilter = screen.getByDisplayValue('All Categories');
    fireEvent.change(categoryFilter, { target: { value: 'todo' } });

    expect(screen.getByText('Posts (1)')).toBeInTheDocument();
    expect(screen.getByText('Test Post 2')).toBeInTheDocument();
    expect(screen.queryByText('Test Post 1')).not.toBeInTheDocument();
  });

  it('generates suggestions when posts are selected', async () => {
    const mockSuggestions = [
      {
        category: mockCategories[2],
        confidence: 0.8,
        reasoning: 'Similar content patterns found',
        similarPosts: ['post-3']
      }
    ];

    (fetch as jest.Mock)
      .mockResolvedValueOnce({
        json: () => Promise.resolve({ success: true, data: mockCategories })
      })
      .mockResolvedValueOnce({
        json: () => Promise.resolve({ success: true, data: mockSuggestions })
      });

    render(<BulkCategorization {...defaultProps} />);

    await waitFor(() => {
      expect(screen.getByText('Test Post 1')).toBeInTheDocument();
    });

    // Select a post
    const checkboxes = screen.getAllByRole('checkbox');
    fireEvent.click(checkboxes[0]);

    // Wait for suggestions to be generated
    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith('/api/categories/suggestions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ postIds: ['post-1'] })
      });
    });

    // Show suggestions
    fireEvent.click(screen.getByText(/Show.*Suggestions/));

    await waitFor(() => {
      expect(screen.getByText('Category Suggestions')).toBeInTheDocument();
      expect(screen.getByText('Custom Category')).toBeInTheDocument();
      expect(screen.getByText('80% confidence')).toBeInTheDocument();
    });
  });

  it('performs bulk recategorization', async () => {
    (fetch as jest.Mock)
      .mockResolvedValueOnce({
        json: () => Promise.resolve({ success: true, data: mockCategories })
      })
      .mockResolvedValueOnce({
        json: () => Promise.resolve({ 
          success: true, 
          data: { successful: 1, failed: 0, results: [], errors: [] }
        })
      });

    render(<BulkCategorization {...defaultProps} />);

    await waitFor(() => {
      expect(screen.getByText('Test Post 1')).toBeInTheDocument();
    });

    // Select a post
    const checkboxes = screen.getAllByRole('checkbox');
    fireEvent.click(checkboxes[0]);

    // Wait for categories to load and select a category
    await waitFor(() => {
      const categorySelect = screen.getByDisplayValue('Select category...');
      fireEvent.change(categorySelect, { target: { value: 'cat-3' } });
    });

    // Click recategorize
    const recategorizeButton = screen.getByRole('button', { name: /recategorize/i });
    fireEvent.click(recategorizeButton);

    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith('/api/categories/cat-3/bulk-assign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          postIds: ['post-1'],
          confidence: 1.0,
          isManual: true
        })
      });
    });

    expect(defaultProps.onPostsRecategorized).toHaveBeenCalledWith(['post-1'], 'cat-3');
  });

  it('exports categorization scheme', async () => {
    (fetch as jest.Mock).mockResolvedValueOnce({
      json: () => Promise.resolve({ success: true, data: mockCategories })
    });

    // Mock URL.createObjectURL and related functions
    global.URL.createObjectURL = jest.fn(() => 'mock-url');
    global.URL.revokeObjectURL = jest.fn();
    
    const mockClick = jest.fn();
    const mockElement = {
      href: '',
      download: '',
      click: mockClick,
    };
    
    const originalCreateElement = document.createElement;
    document.createElement = jest.fn((tagName) => {
      if (tagName === 'a') {
        return mockElement as any;
      }
      return originalCreateElement.call(document, tagName);
    });
    
    const originalAppendChild = document.body.appendChild;
    const originalRemoveChild = document.body.removeChild;
    document.body.appendChild = jest.fn();
    document.body.removeChild = jest.fn();

    render(<BulkCategorization {...defaultProps} />);

    await waitFor(() => {
      expect(screen.getByText('📤 Export Scheme')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('📤 Export Scheme'));

    expect(mockClick).toHaveBeenCalled();
    expect(global.URL.createObjectURL).toHaveBeenCalled();

    // Restore original functions
    document.createElement = originalCreateElement;
    document.body.appendChild = originalAppendChild;
    document.body.removeChild = originalRemoveChild;
  });

  it('handles import categorization scheme', async () => {
    (fetch as jest.Mock)
      .mockResolvedValueOnce({
        json: () => Promise.resolve({ success: true, data: mockCategories })
      })
      .mockResolvedValueOnce({
        json: () => Promise.resolve({ success: true, data: { id: 'new-cat' } })
      })
      .mockResolvedValueOnce({
        json: () => Promise.resolve({ success: true, data: mockCategories })
      });

    // Mock window.alert
    const originalAlert = window.alert;
    window.alert = jest.fn();

    render(<BulkCategorization {...defaultProps} />);

    await waitFor(() => {
      expect(screen.getByText('📥 Import Scheme')).toBeInTheDocument();
    });

    // Create a mock file
    const file = new File([JSON.stringify({
      categories: [{ id: 'new-cat', name: 'New Category', type: 'custom' }],
      version: '1.0'
    })], 'test.json', { type: 'application/json' });

    // Find the hidden file input
    const fileInput = screen.getByRole('button', { name: /import scheme/i }).querySelector('input[type="file"]') as HTMLInputElement;
    
    // Mock FileReader
    const mockFileReader = {
      readAsText: jest.fn(),
      onload: null as any,
      result: JSON.stringify({
        categories: [{ id: 'new-cat', name: 'New Category', type: 'custom' }],
        version: '1.0'
      })
    };
    
    const originalFileReader = global.FileReader;
    global.FileReader = jest.fn(() => mockFileReader) as any;

    // Trigger file change
    Object.defineProperty(fileInput, 'files', {
      value: [file],
      writable: false,
    });
    
    fireEvent.change(fileInput);

    // Simulate FileReader onload
    if (mockFileReader.onload) {
      mockFileReader.onload({ target: { result: mockFileReader.result } } as any);
    }

    await waitFor(() => {
      expect(window.alert).toHaveBeenCalledWith('Categorization scheme imported successfully!');
    });

    // Restore original functions
    window.alert = originalAlert;
    global.FileReader = originalFileReader;
  });

  it('closes when close button is clicked', async () => {
    (fetch as jest.Mock).mockResolvedValueOnce({
      json: () => Promise.resolve({ success: true, data: mockCategories })
    });

    render(<BulkCategorization {...defaultProps} />);

    await waitFor(() => {
      expect(screen.getByText('×')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('×'));
    expect(defaultProps.onClose).toHaveBeenCalled();
  });
});