'use client';
import { useState } from 'react';
import { http } from '@/lib/api/client';
import type { KnowledgeDetail } from '@/lib/knowledge/types';

export function KnowledgeTextEditor({
    path,
    mode = 'text',
    initial,
    onSaved,
    onCancel,
}: {
    path: string;
    mode?: 'text' | 'faq';
    initial?: KnowledgeDetail;
    onSaved: () => void;
    onCancel: () => void;
}) {
    const [name, setName] = useState(initial?.name ?? '');
    const [content, setContent] = useState(initial?.content ?? '');
    const [question, setQuestion] = useState('');
    const [answer, setAnswer] = useState('');
    const [error, setError] = useState('');
    const [saving, setSaving] = useState(false);
    async function save(event: React.FormEvent) {
        event.preventDefault();
        setError('');
        const text = mode === 'faq' ? `Question: ${question.trim()}\n\nAnswer: ${answer.trim()}` : content.trim();
        if (!name.trim() || !text.trim() || (mode === 'faq' && (!question.trim() || !answer.trim()))) {
            setError('Complete the title and knowledge fields.');
            return;
        }
        if (text.length > 24000) {
            setError('Keep the knowledge text within 24,000 characters.');
            return;
        }
        setSaving(true);
        try {
            const body = { name: name.trim(), content: text, ...(initial ? { expectedRevision: initial.revision } : {}) };
            if (initial) await http.patch(path + '/' + initial.id + '/text', body, { loading: false });
            else await http.post(path + '/text', body, { loading: false });
            onSaved();
        } catch (cause) {
            setError(cause instanceof Error ? cause.message : 'Unable to save knowledge.');
        } finally {
            setSaving(false);
        }
    }
    return (
        <form className="knowledge-editor" onSubmit={(event) => void save(event)}>
            <div className="knowledge-editor-intro">
                <strong>{mode === 'faq' ? 'One clear question. One useful answer.' : 'The details that make your assistant helpful.'}</strong>
                <p>
                    {mode === 'faq'
                        ? 'Use the words your visitors would use. Add the answer you want your assistant to learn.'
                        : 'Add accurate facts, policies or product information. Clear headings and short paragraphs work best.'}
                </p>
            </div>
            <label>
                Title
                <input
                    className="form-input"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    required
                    maxLength={200}
                    placeholder={mode === 'faq' ? 'Returns and refunds' : 'Company information'}
                    disabled={saving}
                />
            </label>
            {mode === 'faq' ? (
                <>
                    <label>
                        Question
                        <textarea
                            className="form-input"
                            value={question}
                            onChange={(event) => setQuestion(event.target.value)}
                            maxLength={2000}
                            required
                            rows={2}
                            disabled={saving}
                            placeholder="e.g. How can I return an order?"
                        />
                    </label>
                    <label>
                        Answer
                        <textarea
                            className="form-input"
                            value={answer}
                            onChange={(event) => setAnswer(event.target.value)}
                            maxLength={21000}
                            required
                            rows={5}
                            disabled={saving}
                            placeholder="Include the steps, conditions and useful links…"
                        />
                    </label>
                </>
            ) : (
                <label>
                    Knowledge text
                    <textarea
                        className="form-input"
                        value={content}
                        onChange={(event) => setContent(event.target.value)}
                        maxLength={24000}
                        required
                        rows={12}
                        disabled={saving}
                        placeholder="Add the facts you want your assistant to know…"
                    />
                    <span className="knowledge-editor-hint">{content.length.toLocaleString()} / 24,000 characters · English and Urdu supported</span>
                </label>
            )}
            {mode === 'faq' && (question.trim() || answer.trim()) && (
                <aside className="knowledge-answer-preview" aria-label="Question and answer preview">
                    <span className="assistant-kicker">KNOWLEDGE PREVIEW</span>
                    <strong>{question || 'Your visitor’s question'}</strong>
                    <p>{answer || 'Your reference answer will appear here.'}</p>
                </aside>
            )}
            <p className="knowledge-editor-hint knowledge-save-note">
                {initial?.activeRevision ? 'The current knowledge stays available until this update is indexed.' : 'Your text will be indexed automatically after saving.'}
            </p>
            {error && (
                <div className="knowledge-error" role="alert">
                    {error}
                </div>
            )}
            <div className="knowledge-dialog-actions">
                <button type="button" className="btn btn-secondary" disabled={saving} onClick={onCancel}>
                    Cancel
                </button>
                <button className="btn btn-primary" disabled={saving}>
                    {saving ? 'Saving…' : initial ? 'Save update' : 'Add knowledge'}
                </button>
            </div>
        </form>
    );
}
