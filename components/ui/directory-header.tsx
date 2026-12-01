export function DirectoryHeader({ eyebrow, title, description, actions }: { eyebrow: string; title: string; description: string; actions?: React.ReactNode }) {
    return (
        <header className="directory-header">
            <div>
                <span className="eyebrow">{eyebrow}</span>
                <h1>{title}</h1>
                <p>{description}</p>
            </div>
            {actions && <div className="directory-actions">{actions}</div>}
        </header>
    );
}
