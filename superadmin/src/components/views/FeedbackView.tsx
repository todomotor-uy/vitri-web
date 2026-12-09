'use client'

import { Filters, useData } from '../DataProvider'
import { PageHeader } from '../pieces'
import { FeedbackList } from './FeedbackList'

export default function FeedbackView() {
  const { tenant, siteName, siteUrl, reload } = useData()
  return (
    <>
      <PageHeader title="Comentarios" sub="Lo que la gente manda desde los sitios." />
      <Filters period={false} />
      <FeedbackList key={tenant} tenant={tenant} siteName={siteName} siteUrl={siteUrl} onChange={reload} />
    </>
  )
}
