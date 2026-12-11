# Birthdays and Customers: how to switch it on and test it

1. Supabase: SQL Editor, New snippet, paste the whole of `supabase/menuz_server_8.sql`, Run. (Safe to run twice.)
2. Restaurant app: Profile, Customers. Turn on "Send birthday messages", write the message, type the reward, pick day before or on the day, Save.
3. Customer app: create an account with a mobile number and a birthday of today.
4. Scan a table of that restaurant as that guest, so they count as a customer.
5. Restaurant app, Customers: the guest is under "Today's birthdays". Tap Send: WhatsApp opens with the message and their first name.
6. The guest's Prizes shows the birthday reward until midnight of the birthday. The waiter marks it used from the guest card.
7. Waiter test: on a guest card with no birthday, "Birthday not given yet" with Day, Month and Save.
