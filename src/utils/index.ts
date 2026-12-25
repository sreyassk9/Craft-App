export function createPageUrl(pageName: string) {
    return '/' + pageName.replace(/ /g, '-');
}

function normalizeCsvHeader(header: string) {
    return header
        .trim()
        .toLowerCase()
        .replace(/\s+/g, '_')
        .replace(/[^a-z0-9_]/g, '');
}

export function parseCsv(text: string) {
    const rows: string[][] = [];
    let current = '';
    let row: string[] = [];
    let inQuotes = false;

    for (let i = 0; i < text.length; i += 1) {
        const char = text[i];
        const nextChar = text[i + 1];

        if (inQuotes) {
            if (char === '"') {
                if (nextChar === '"') {
                    current += '"';
                    i += 1;
                } else {
                    inQuotes = false;
                }
            } else {
                current += char;
            }
        } else if (char === '"') {
            inQuotes = true;
        } else if (char === ',') {
            row.push(current);
            current = '';
        } else if (char === '\r') {
            continue;
        } else if (char === '\n') {
            row.push(current);
            rows.push(row);
            row = [];
            current = '';
        } else {
            current += char;
        }
    }

    if (current !== '' || row.length > 0) {
        row.push(current);
        rows.push(row);
    }

    return rows;
}

export function csvToObjects(text: string) {
    const rows = parseCsv(text).map(row => row.map(cell => cell.trim()));
    const filteredRows = rows.filter((row, index) => index === 0 || row.some(cell => cell !== ''));
    if (filteredRows.length <= 1) {
        return [];
    }

    const headers = filteredRows[0].map(normalizeCsvHeader);
    return filteredRows.slice(1).map(row => {
        const obj: Record<string, string> = {};
        headers.forEach((header, index) => {
            obj[header] = row[index] ?? '';
        });
        return obj;
    });
}

export function downloadCsvFile(filename: string, rows: Array<Array<string | number | undefined>>) {
    const csv = rows
        .map(row =>
            row
                .map(cell => {
                    const value = cell == null ? '' : String(cell);
                    return `"${value.replace(/"/g, '""')}"`;
                })
                .join(',')
        )
        .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}
