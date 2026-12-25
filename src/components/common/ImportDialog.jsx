import React from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';

export default function ImportDialog({
  open,
  onOpenChange,
  title,
  description,
  acceptedFileTypes = '.csv',
  templateHeaders = [],
  exampleRow = [],
  onFileSelected,
  onDownloadTemplate,
}) {
  const fileInputRef = React.useRef(null);

  const handleChooseFile = () => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  const handleFileChange = (event) => {
    const file = event.target.files && event.target.files[0];
    if (file) {
      onFileSelected(file);
    }
    if (event.target) {
      event.target.value = null;
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>

        <p className="text-sm text-muted-foreground">{description}</p>

        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-border bg-muted/10 p-4">
            <h3 className="text-sm font-semibold">Do</h3>
            <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
              <li>Use a CSV file with the header row exactly as shown.</li>
              <li>Keep each row on a separate line and do not add extra sheets.</li>
              <li>Leave optional fields empty when you don’t have a value.</li>
            </ul>
          </div>
          <div className="rounded-xl border border-border bg-muted/10 p-4">
            <h3 className="text-sm font-semibold">Don't</h3>
            <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
              <li>Rename, remove, or reorder the header columns.</li>
              <li>Include formulas, merged cells, or hidden sheets.</li>
              <li>Upload blank rows before the header row.</li>
            </ul>
          </div>
        </div>

        <div className="mt-6 overflow-x-auto rounded-lg border border-border bg-background p-4">
          <table className="min-w-full text-sm">
            <thead>
              <tr>
                {templateHeaders.map((header) => (
                  <th key={header} className="border-b border-border/70 px-3 py-2 text-left font-semibold text-muted-foreground">
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr className="bg-muted/10">
                {exampleRow.map((value, index) => (
                  <td key={index} className="border-b border-border/70 px-3 py-2 text-left text-muted-foreground">
                    {value}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Button variant="secondary" onClick={onDownloadTemplate}>
            Download Template
          </Button>
          <Button variant="outline" onClick={handleChooseFile}>
            Choose File
          </Button>
          <span className="text-sm text-muted-foreground">Accepted file type: {acceptedFileTypes}</span>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept={acceptedFileTypes}
          onChange={handleFileChange}
          className="hidden"
        />
      </DialogContent>
    </Dialog>
  );
}
