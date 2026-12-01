// The checkout links, one per tier, in the order KonfHub lists them.
//
// KonfHub gives a direct URL per ticket, and landing somebody on the right one
// is the whole job of an invite mail. These go into a campaign's `cta_url`,
// which is a campaign-level merge value — the same link for everybody on that
// send — so the tier is chosen when the campaign is set up, not by the reader.
//
// Two things about Super Early Bird are worth knowing before it is used:
//
//   It carries selectedCode=SUPEREBWL299, an access code. That is what makes it
//   the head start the waitlist was promised: the tier is not otherwise
//   reachable, so sending this link to the wrong list gives away a price.
//
//   It already carries utm_medium=mail&utm_source=invite. AMS records UTM
//   source and medium from the booking webhook, so anybody who buys through it
//   is attributable to the invite — which is the only way to know afterwards
//   whether the mail did anything. The other three say utm_source=website and
//   will look like ordinary traffic; give them their own UTM if that matters.

export type Tier = {
  id: string;
  label: string;
  /** What the reader will actually be asked to pay. Verified on the live
   *  checkout on 30 August by opening each link, not taken from the order the
   *  ids arrived in. */
  price: string;
  url: string;
  /** An access code in the link, meaning the tier is not otherwise reachable. */
  code?: string;
  note?: string;
};

export const CHECKOUT: Tier[] = [
  {
    id: '119173',
    label: 'Super Early Bird',
    price: '\u20b9299',
    code: 'SUPEREBWL299',
    note: 'the waitlist head start — access code in the link, already tagged as invite',
    url: 'https://konfhub.com/checkout/devfest-gnr-26?ticketId=119173%7C1%3B&selectedCode=SUPEREBWL299&utm_medium=mail&utm_source=invite',
  },
  {
    id: '119172',
    label: 'Early Bird',
    price: '\u20b9499',
    url: 'https://konfhub.com/checkout/devfest-gnr-26?ticketId=119172%7C1%3B&utm_source=website',
  },
  {
    id: '119174',
    label: 'Regular',
    price: '\u20b9749',
    url: 'https://konfhub.com/checkout/devfest-gnr-26?ticketId=119174%7C1%3B&utm_source=website',
  },
  {
    id: '119175',
    label: 'Tatkal',
    price: '\u20b9999',
    url: 'https://konfhub.com/checkout/devfest-gnr-26?ticketId=119175%7C1%3B&utm_source=website',
  },
];

/** The whole event, when a mail should not push one tier over another. */
export const ALL_TICKETS = 'https://konfhub.com/devfest-gnr-26';
