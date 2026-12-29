// A reviewer can resolve a report, never edit a creator's media or profile.
routerAdd('POST', '/api/studio/community/review', e => {
  if (!e.auth || !e.auth.verified()) throw new ForbiddenError('Verify your email to review reports.');
  const body = e.requestInfo().body;
  if (typeof body.report !== 'string' || !/^[a-z0-9]{15}$/.test(body.report) || typeof body.hide !== 'boolean')
    throw new BadRequestError('Choose a report and a decision.');

  $app.runInTransaction(app => {
    const reviewer = app.findRecordsByFilter('studio_moderators', 'owner = {:id}', '', 1, 0, { id: e.auth.id });
    if (!reviewer.length) throw new ForbiddenError('Only an assigned reviewer can resolve a report.');
    const report = app.findRecordById('studio_reports', body.report);
    if (report.getBool('resolved')) throw new BadRequestError('This report has already been reviewed.');
    if (body.hide) {
      const post = app.findRecordById('studio_posts', report.getString('post'));
      post.set('blocked', true);
      app.save(post);
    }
    report.set('resolved', true);
    report.set('decision', body.hide ? 'hide' : 'dismiss');
    report.set('reviewer', e.auth.id);
    app.save(report);
  });
  return e.json(200, { resolved: true });
}, $apis.requireAuth('users'));
