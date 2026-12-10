import { FileCheck2, FolderOpen, HardDrive } from 'lucide-react'
import { FILE_KINDS } from '@/components/campaign/options'
import { formatBytes } from '@/lib/campaign'
import { FileUpload } from '../FileUpload'
import { SectionWrap, type SectionProps } from './shared'

export function DocumentsSection({ campaign, update }: SectionProps) {
  const totalSize = campaign.documents.reduce((sum, file) => sum + file.size, 0)

  return (
    <SectionWrap
      id="documents"
      index="08"
      title="Files & Documents"
      description="Keep important campaign documents and supporting materials in one place."
      aside={
        <span className="count-pill">
          <HardDrive size={13} /> {formatBytes(totalSize)}
        </span>
      }
    >
      <div className="document-kinds">
        <span className="document-kinds-label"><FileCheck2 size={13} /> Accepted documents</span>
        <div className="chip-row">
          {FILE_KINDS.map((kind) => (
            <span className="kind-chip" key={kind}>{kind}</span>
          ))}
        </div>
      </div>

      <FileUpload
        variant="list"
        title="Drop campaign documents here"
        hint="PDF, DOCX, XLSX, images · drag and drop or browse"
        accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,image/*"
        files={campaign.documents}
        onChange={(documents) => update({ documents })}
      />

      {campaign.documents.length === 0 && (
        <div className="document-tip">
          <FolderOpen size={15} />
          <p>
            Contracts and payment proofs added here stay linked to the campaign. Your agency and creators
            can view them once the campaign is published.
          </p>
        </div>
      )}
    </SectionWrap>
  )
}
