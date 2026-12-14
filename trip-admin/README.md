# Trip Responses · Travel Fin Global

Password-protected viewer for Sri Lanka questionnaire responses. Each response is shown
laid out like the form the guest filled in, with chosen options highlighted.

- Live: https://travelfin-responses.netlify.app
- Data comes from the trip form site's database through `https://travelfin-srilanka-trip.netlify.app/api/responses`.
- Sign in with the `ADMIN_PASSWORD` environment variable set on the **travelfin-srilanka-trip** Netlify project.
  To change the password, edit that variable in Netlify and redeploy the form site.
- Filter by form (Sri Lanka or Outbound) and by status. Each response shows which form it came from.
- Status (new, contacted, quoted, booked, closed) is saved back to the database.
